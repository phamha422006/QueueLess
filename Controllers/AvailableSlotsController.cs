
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
[Authorize(Roles = "Customer")]
public class AvailableSlotsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly VietnamTimeService _vietnamTimeService;

    public AvailableSlotsController(
        AppDbContext context,
        UserManager<ApplicationUser> userManager,
        VietnamTimeService vietnamTimeService)
    {
        _context = context;
        _userManager = userManager;
        _vietnamTimeService = vietnamTimeService;
    }

    // GET: api/appointments/available-slots
    // Customer tìm các khung giờ còn trống theo dịch vụ và ngày.
    [HttpGet("available-slots")]
    public async Task<IActionResult> GetAvailableSlots(
        [FromQuery] AvailableSlotQueryDto dto)
    {
        // 1. Kiểm tra dịch vụ có tồn tại và đang hoạt động.
        var service = await _context.Services
            .AsNoTracking()
            .FirstOrDefaultAsync(s =>
                s.ServiceId == dto.ServiceId &&
                s.IsActive);

        if (service == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy dịch vụ hoặc dịch vụ đã ngừng hoạt động."
            });
        }

        // 2. Lấy thời gian hiện tại theo giờ Việt Nam.
        var vietnamNow = _vietnamTimeService.ToVietnamTime(
            DateTime.UtcNow);

        var vietnamToday = DateOnly.FromDateTime(vietnamNow);

        // Không cho phép tìm lịch trong quá khứ.
        if (dto.Date < vietnamToday)
        {
            return BadRequest(new
            {
                message = "Không thể tìm lịch trống trong quá khứ."
            });
        }

        // 3. Xác định khoảng thời gian của ngày tìm kiếm theo giờ Việt Nam.
        var localDateStart = dto.Date.ToDateTime(
            TimeOnly.MinValue);

        var localDateEnd = localDateStart.AddDays(1);

        // Chuyển đầu ngày và cuối ngày sang UTC để truy vấn Database.
        var dateStartUtc = _vietnamTimeService.ToUtc(
            localDateStart);

        var dateEndUtc = _vietnamTimeService.ToUtc(
            localDateEnd);

        // 4. Lấy danh sách tài khoản có quyền Staff.
        var staffUsers = await _userManager.GetUsersInRoleAsync("Staff");

        var staffIds = staffUsers
            .Where(s => s.IsActive)
            .Where(s =>
                !dto.StaffId.HasValue ||
                s.Id == dto.StaffId.Value)
            .Select(s => s.Id)
            .ToList();

        if (staffIds.Count == 0)
        {
            return Ok(new List<AvailableSlotResponseDto>());
        }

        // 5. Xác định thứ trong tuần theo ngày Việt Nam.
        // 0 = Chủ nhật, 1 = Thứ hai, ..., 6 = Thứ bảy.
        byte dayOfWeek = (byte)dto.Date.DayOfWeek;

        // 6. Lấy lịch làm việc đang hoạt động của nhân viên.
        // StartTime và EndTime được hiểu là giờ Việt Nam.
        var schedules = await _context.StaffSchedules
            .AsNoTracking()
            .Where(s =>
                staffIds.Contains(s.StaffId) &&
                s.DayOfWeek == dayOfWeek &&
                s.IsActive)
            .ToListAsync();

        if (schedules.Count == 0)
        {
            return Ok(new List<AvailableSlotResponseDto>());
        }

        // 7. Lấy các lịch hẹn đang chiếm khung giờ.
        // Database lưu StartAt và EndAt theo UTC.
        // Pending và Confirmed mới được tính là đang bận.
        var busyAppointments = await _context.Appointments
            .AsNoTracking()
            .Where(a =>
                a.StaffId.HasValue &&
                staffIds.Contains(a.StaffId.Value) &&
                (a.Status == "Pending" ||
                 a.Status == "Confirmed") &&
                a.StartAt < dateEndUtc &&
                a.EndAt > dateStartUtc)
            .Select(a => new
            {
                StaffId = a.StaffId!.Value,
                a.StartAt,
                a.EndAt
            })
            .ToListAsync();

        var result = new List<AvailableSlotResponseDto>();

        // 8. Tạo các khung giờ, mỗi khung cách nhau 30 phút.
        foreach (var schedule in schedules)
        {
            var staff = staffUsers.First(s =>
                s.Id == schedule.StaffId);

            var currentTime = schedule.StartTime;

            while (currentTime < schedule.EndTime)
            {
                // Tạo thời gian bắt đầu theo giờ Việt Nam.
                var localStartAt = dto.Date.ToDateTime(currentTime);

                // Tính thời gian kết thúc theo thời lượng dịch vụ.
                var localEndAt = localStartAt.AddMinutes(
                    service.DurationMinutes);

                // Không tạo lịch vượt quá giờ kết thúc ca làm.
                if (localEndAt.TimeOfDay > schedule.EndTime.ToTimeSpan())
                {
                    break;
                }

                // Không trả về khung giờ đã qua.
                if (localStartAt <= vietnamNow)
                {
                    currentTime = currentTime.AddMinutes(30);
                    continue;
                }

                // Chuyển thời gian Việt Nam sang UTC.
                var startAtUtc = _vietnamTimeService.ToUtc(
                    localStartAt);

                var endAtUtc = _vietnamTimeService.ToUtc(
                    localEndAt);

                // Kiểm tra nhân viên có lịch hẹn bị trùng không.
                bool isBusy = busyAppointments.Any(a =>
                    a.StaffId == schedule.StaffId &&
                    startAtUtc < a.EndAt &&
                    endAtUtc > a.StartAt);

                if (!isBusy)
                {
                    result.Add(new AvailableSlotResponseDto
                    {
                        StaffId = staff.Id,
                        StaffName = staff.FullName,

                        // API trả thời gian UTC.
                        // Frontend sẽ chuyển sang giờ Việt Nam để hiển thị.
                        StartAt = startAtUtc,
                        EndAt = endAtUtc
                    });
                }

                // Khung giờ tiếp theo cách 30 phút.
                currentTime = currentTime.AddMinutes(30);
            }
        }

        // 9. Sắp xếp theo giờ bắt đầu và tên nhân viên.
        var availableSlots = result
            .OrderBy(s => s.StartAt)
            .ThenBy(s => s.StaffName)
            .ToList();

        return Ok(availableSlots);
    }
}
