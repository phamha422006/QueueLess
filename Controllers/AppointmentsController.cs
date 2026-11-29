
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QueueLess.Api.Data;
using QueueLess.Api.DTOs.Appointments;
using QueueLess.Api.Models;
using QueueLess.Api.Services;

namespace QueueLess.Api.Controllers;

[ApiController]
[Route("api/appointments")]
[Authorize(Roles = "Admin,Staff,Customer")]
public class AppointmentsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly VietnamTimeService _vietnamTimeService;

    public AppointmentsController(
        AppDbContext context,
        UserManager<ApplicationUser> userManager,
        VietnamTimeService vietnamTimeService)
    {
        _context = context;
        _userManager = userManager;
        _vietnamTimeService = vietnamTimeService;
    }

    // =========================================================
    // POST: api/appointments
    // Customer đặt lịch hẹn trước.
    // Thời gian gửi lên được hiểu là giờ Việt Nam.
    // Thời gian lưu trong database được chuyển sang UTC.
    // =========================================================
    [HttpPost]
    [Authorize(Roles = "Customer")]
    public async Task<IActionResult> CreateAppointment(
        [FromBody] CreateAppointmentDto dto)
    {
        // Lấy ID Customer từ JWT Token.
        var userIdValue = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdValue, out var customerId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        // Chỉ chấp nhận DateTime không có múi giờ trong request.
        // Giá trị này được quy ước là giờ Việt Nam.
        if (dto.StartAt.Kind != DateTimeKind.Unspecified)
        {
            return BadRequest(new
            {
                message = "StartAt phải sử dụng giờ Việt Nam, không gửi kèm Z hoặc múi giờ."
            });
        }

        var vietnamNow = _vietnamTimeService.ToVietnamTime(
            DateTime.UtcNow);

        // Không cho phép đặt lịch trong quá khứ.
        if (dto.StartAt <= vietnamNow)
        {
            return BadRequest(new
            {
                message = "Không thể đặt lịch trong quá khứ."
            });
        }

        // Kiểm tra dịch vụ có tồn tại và đang hoạt động.
        var service = await _context.Services
            .FirstOrDefaultAsync(s =>
                s.ServiceId == dto.ServiceId &&
                s.IsActive);

        if (service == null)
        {
            return BadRequest(new
            {
                message = "Dịch vụ không tồn tại hoặc đã ngừng hoạt động."
            });
        }

        // Kiểm tra nhân viên có tồn tại và đang hoạt động.
        var staff = await _userManager.FindByIdAsync(
            dto.StaffId.ToString());

        if (staff == null || !staff.IsActive)
        {
            return BadRequest(new
            {
                message = "Nhân viên không tồn tại hoặc đã ngừng hoạt động."
            });
        }

        // Đảm bảo tài khoản được chọn có vai trò Staff.
        if (!await _userManager.IsInRoleAsync(staff, "Staff"))
        {
            return BadRequest(new
            {
                message = "Tài khoản được chọn không phải nhân viên."
            });
        }

        // Tính thời gian kết thúc dựa trên thời lượng dịch vụ.
        var vietnamStartAt = dto.StartAt;

        var vietnamEndAt = vietnamStartAt.AddMinutes(
            service.DurationMinutes);

        // Không cho phép lịch hẹn kéo dài sang ngày hôm sau.
        if (vietnamStartAt.Date != vietnamEndAt.Date)
        {
            return BadRequest(new
            {
                message = "Lịch hẹn không được kéo dài sang ngày hôm sau."
            });
        }

        // Xác định thứ trong tuần theo giờ Việt Nam.
        var dayOfWeek = (byte)vietnamStartAt.DayOfWeek;

        var startTime = TimeOnly.FromDateTime(
            vietnamStartAt);

        var endTime = TimeOnly.FromDateTime(
            vietnamEndAt);

        // Kiểm tra lịch làm việc của nhân viên.
        var schedule = await _context.StaffSchedules
            .FirstOrDefaultAsync(s =>
                s.StaffId == dto.StaffId &&
                s.DayOfWeek == dayOfWeek &&
                s.IsActive &&
                s.StartTime <= startTime &&
                s.EndTime >= endTime);

        if (schedule == null)
        {
            return BadRequest(new
            {
                message = "Nhân viên không làm việc trong khung giờ này."
            });
        }

        // Chuyển giờ Việt Nam sang UTC trước khi truy vấn
        // và lưu lịch hẹn trong database.
        var utcStartAt = _vietnamTimeService.ToUtc(
            vietnamStartAt);

        var utcEndAt = _vietnamTimeService.ToUtc(
            vietnamEndAt);

        // Kiểm tra nhân viên đã có lịch Pending hoặc Confirmed
        // bị trùng với khoảng thời gian khách hàng chọn hay chưa.
        var isStaffBusy = await _context.Appointments
            .AnyAsync(a =>
                a.StaffId == dto.StaffId &&
                (a.Status == "Pending" ||
                 a.Status == "Confirmed") &&
                a.StartAt < utcEndAt &&
                a.EndAt > utcStartAt);

        if (isStaffBusy)
        {
            return Conflict(new
            {
                message = "Khung giờ này đã có người đặt. Vui lòng chọn thời gian khác."
            });
        }

        // Tạo lịch hẹn mới với trạng thái Pending.
        var appointment = new Appointment
        {
            CustomerId = customerId,
            ServiceId = dto.ServiceId,
            StaffId = dto.StaffId,
            StartAt = utcStartAt,
            EndAt = utcEndAt,
            Status = "Pending",
            Notes = dto.Notes,
            CreatedAt = DateTime.UtcNow
        };

        _context.Appointments.Add(appointment);

        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetAppointmentById),
            new { id = appointment.AppointmentId },
            new
            {
                message = "Đặt lịch thành công. Vui lòng chờ xác nhận.",
                appointmentId = appointment.AppointmentId,
                customerId = appointment.CustomerId,
                serviceId = appointment.ServiceId,
                staffId = appointment.StaffId,
                startAt = DateTime.SpecifyKind(
                    appointment.StartAt,
                    DateTimeKind.Utc),
                endAt = DateTime.SpecifyKind(
                    appointment.EndAt,
                    DateTimeKind.Utc),
                status = appointment.Status
            });
    }

    // =========================================================
    // GET: api/appointments/my
    // Customer xem danh sách lịch hẹn của chính mình.
    // =========================================================
    [HttpGet("my")]
    [Authorize(Roles = "Customer")]
    public async Task<IActionResult> GetMyAppointments()
    {
        var userIdValue = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdValue, out var customerId))
        {
            return Unauthorized();
        }

        var appointments = await GetAppointmentQuery()
            .Where(a => a.CustomerId == customerId)
            .OrderByDescending(a => a.StartAt)
            .ToListAsync();

        // SQL Server datetime2 không lưu DateTime.Kind.
        // Đánh dấu lại các thời gian đã được lưu theo UTC.
        foreach (var appointment in appointments)
        {
            MarkAppointmentTimesAsUtc(appointment);
        }

        return Ok(appointments);
    }

    // =========================================================
    // GET: api/appointments
    // Admin xem tất cả lịch.
    // Staff xem lịch được phân công.
    // Customer xem lịch của chính mình.
    // =========================================================
    [HttpGet]
    public async Task<IActionResult> GetAppointments()
    {
        var query = GetAppointmentQuery();

        if (User.IsInRole("Staff"))
        {
            var userIdValue = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdValue, out var staffId))
            {
                return Unauthorized();
            }

            query = query.Where(a => a.StaffId == staffId);
        }
        else if (User.IsInRole("Customer"))
        {
            var userIdValue = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdValue, out var customerId))
            {
                return Unauthorized();
            }

            query = query.Where(a => a.CustomerId == customerId);
        }

        var appointments = await query
            .OrderByDescending(a => a.StartAt)
            .ToListAsync();

        // Chuẩn hóa DateTime sau khi dữ liệu đã được lấy từ SQL.
        foreach (var appointment in appointments)
        {
            MarkAppointmentTimesAsUtc(appointment);
        }

        return Ok(appointments);
    }

    // =========================================================
    // GET: api/appointments/{id}
    // Xem chi tiết một lịch hẹn theo quyền tài khoản.
    // =========================================================
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetAppointmentById(int id)
    {
        var appointment = await GetAppointmentQuery()
            .FirstOrDefaultAsync(a => a.AppointmentId == id);

        if (appointment == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy lịch hẹn."
            });
        }

        // Staff chỉ được xem lịch được phân công.
        if (User.IsInRole("Staff"))
        {
            var userIdValue = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdValue, out var staffId))
            {
                return Unauthorized();
            }

            if (appointment.StaffId != staffId)
            {
                return Forbid();
            }
        }
        // Customer chỉ được xem lịch của chính mình.
        else if (User.IsInRole("Customer"))
        {
            var userIdValue = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdValue, out var customerId))
            {
                return Unauthorized();
            }

            if (appointment.CustomerId != customerId)
            {
                return Forbid();
            }
        }

        MarkAppointmentTimesAsUtc(appointment);

        return Ok(appointment);
    }

    // =========================================================
    // PATCH: api/appointments/{id}/status
    // Cập nhật trạng thái lịch hẹn theo vai trò.
    // =========================================================
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateAppointmentStatus(
        int id,
        [FromBody] UpdateAppointmentStatusDto dto)
    {
        var appointment = await _context.Appointments
            .FirstOrDefaultAsync(a => a.AppointmentId == id);

        if (appointment == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy lịch hẹn."
            });
        }

        var userIdValue = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdValue, out var userId))
        {
            return Unauthorized();
        }

        var newStatus = dto.Status?.Trim();

        // Customer chỉ được hủy lịch của chính mình
        // khi lịch đang ở trạng thái Pending.
        if (User.IsInRole("Customer"))
        {
            if (appointment.CustomerId != userId)
            {
                return Forbid();
            }

            if (appointment.Status != "Pending" ||
                newStatus != "Cancelled")
            {
                return BadRequest(new
                {
                    message = "Customer chỉ được hủy lịch đang chờ xác nhận."
                });
            }
        }
        // Staff chỉ được xác nhận hoặc từ chối lịch
        // được phân công và đang ở trạng thái Pending.
        else if (User.IsInRole("Staff"))
        {
            if (appointment.StaffId != userId)
            {
                return Forbid();
            }

            if (appointment.Status != "Pending" ||
                (newStatus != "Confirmed" &&
                 newStatus != "Rejected"))
            {
                return BadRequest(new
                {
                    message = "Staff chỉ được xác nhận hoặc từ chối lịch đang chờ xác nhận."
                });
            }
        }
        // Admin được phép thực hiện các chuyển trạng thái:
        // Pending -> Confirmed / Rejected / Cancelled
        // Confirmed -> Completed / Cancelled
        else if (User.IsInRole("Admin"))
        {
            var isValidTransition =
                (appointment.Status == "Pending" &&
                 (newStatus == "Confirmed" ||
                  newStatus == "Rejected" ||
                  newStatus == "Cancelled"))
                ||
                (appointment.Status == "Confirmed" &&
                 (newStatus == "Completed" ||
                  newStatus == "Cancelled"));

            if (!isValidTransition)
            {
                return BadRequest(new
                {
                    message = "Không thể chuyển lịch hẹn sang trạng thái này."
                });
            }
        }

        appointment.Status = newStatus!;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật trạng thái lịch hẹn thành công.",
            appointmentId = appointment.AppointmentId,
            status = appointment.Status
        });
    }

    // =========================================================
    // Truy vấn chung để lấy thông tin lịch hẹn.
    // Không xử lý DateTime.Kind ở đây vì EF Core cần dịch
    // biểu thức Select sang SQL Server.
    // =========================================================
    private IQueryable<AppointmentResponseDto> GetAppointmentQuery()
    {
        return _context.Appointments
            .AsNoTracking()
            .Select(a => new AppointmentResponseDto
            {
                AppointmentId = a.AppointmentId,
                CustomerId = a.CustomerId,
                CustomerName = a.Customer.FullName,
                ServiceId = a.ServiceId,
                ServiceName = a.Service.Name,
                StaffId = a.StaffId,
                StaffName = a.Staff != null
                    ? a.Staff.FullName
                    : null,
                StartAt = a.StartAt,
                EndAt = a.EndAt,
                Status = a.Status,
                Notes = a.Notes,
                CreatedAt = a.CreatedAt
            });
    }

    // =========================================================
    // Chuẩn hóa DateTime sau khi truy vấn SQL Server.
    // Gắn DateTimeKind.Utc để JSON trả về có hậu tố Z.
    // Không thay đổi giá trị thời gian thực tế.
    // =========================================================
    private static void MarkAppointmentTimesAsUtc(
        AppointmentResponseDto appointment)
    {
        appointment.StartAt = DateTime.SpecifyKind(
            appointment.StartAt,
            DateTimeKind.Utc);

        appointment.EndAt = DateTime.SpecifyKind(
            appointment.EndAt,
            DateTimeKind.Utc);

        appointment.CreatedAt = DateTime.SpecifyKind(
            appointment.CreatedAt,
            DateTimeKind.Utc);
    }
}
