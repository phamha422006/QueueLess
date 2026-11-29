
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QueueLess.Api.Data;
using QueueLess.Api.DTOs.StaffSchedule;
using QueueLess.Api.Models;

namespace QueueLess.Api.Controllers;

[ApiController]
[Route("api/staff-schedules")]
[Authorize(Roles = "Admin,Staff")]
public class StaffScheduleController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly UserManager<ApplicationUser> _userManager;

    public StaffScheduleController(
        AppDbContext context,
        UserManager<ApplicationUser> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    // POST: api/staff-schedules
    // Chỉ Admin được tạo lịch làm việc.
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateSchedule(
        CreateStaffScheduleDto dto)
    {
        // Kiểm tra giờ bắt đầu và kết thúc.
        if (dto.EndTime <= dto.StartTime)
        {
            return BadRequest(new
            {
                message = "Giờ kết thúc phải sau giờ bắt đầu."
            });
        }

        // Kiểm tra tài khoản nhân viên có tồn tại không.
        var staff = await _userManager.FindByIdAsync(
            dto.StaffId.ToString());

        if (staff == null ||
            !await _userManager.IsInRoleAsync(staff, "Staff"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy nhân viên."
            });
        }

        if (!staff.IsActive)
        {
            return BadRequest(new
            {
                message = "Nhân viên đang bị vô hiệu hóa."
            });
        }

        // Kiểm tra lịch làm việc bị trùng giờ.
        bool isOverlapping = await _context.StaffSchedules
            .AnyAsync(s =>
                s.StaffId == dto.StaffId &&
                s.DayOfWeek == dto.DayOfWeek &&
                s.IsActive &&
                dto.StartTime < s.EndTime &&
                dto.EndTime > s.StartTime);

        if (isOverlapping)
        {
            return Conflict(new
            {
                message = "Lịch làm việc bị trùng giờ."
            });
        }

        var schedule = new StaffSchedule
        {
            StaffId = dto.StaffId,
            DayOfWeek = dto.DayOfWeek,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            IsActive = true
        };

        _context.StaffSchedules.Add(schedule);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetSchedules),
            new
            {
                scheduleId = schedule.ScheduleId
            },
            new
            {
                message = "Tạo lịch làm việc thành công.",
                scheduleId = schedule.ScheduleId
            });
    }

    // GET: api/staff-schedules
    // Admin xem tất cả lịch; Staff chỉ xem lịch của mình.
    [HttpGet]
    public async Task<IActionResult> GetSchedules()
    {
        var query = _context.StaffSchedules
            .AsNoTracking()
            .AsQueryable();

        if (User.IsInRole("Staff"))
        {
            var userId = User.FindFirstValue(
                ClaimTypes.NameIdentifier);

            if (!int.TryParse(userId, out int staffId))
            {
                return Unauthorized();
            }

            query = query.Where(s => s.StaffId == staffId);
        }

        var schedules = await (
            from schedule in query
            join staff in _userManager.Users
                on schedule.StaffId equals staff.Id
            orderby schedule.StaffId, schedule.DayOfWeek
            select new StaffScheduleResponseDto
            {
                ScheduleId = schedule.ScheduleId,
                StaffId = schedule.StaffId,
                StaffName = staff.FullName,
                DayOfWeek = schedule.DayOfWeek,
                StartTime = schedule.StartTime,
                EndTime = schedule.EndTime,
                IsActive = schedule.IsActive
            }
        ).ToListAsync();

        return Ok(schedules);
    }

    // PUT: api/staff-schedules/{id}
    // Chỉ Admin được cập nhật lịch.
    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateSchedule(
        int id,
        UpdateStaffScheduleDto dto)
    {
        if (dto.EndTime <= dto.StartTime)
        {
            return BadRequest(new
            {
                message = "Giờ kết thúc phải sau giờ bắt đầu."
            });
        }

        var schedule = await _context.StaffSchedules
            .FirstOrDefaultAsync(s => s.ScheduleId == id);

        if (schedule == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy lịch làm việc."
            });
        }

        if (!schedule.IsActive)
        {
            return BadRequest(new
            {
                message = "Lịch làm việc đã bị vô hiệu hóa."
            });
        }

        // Kiểm tra lịch mới có trùng với lịch khác không.
        bool isOverlapping = await _context.StaffSchedules
            .AnyAsync(s =>
                s.ScheduleId != id &&
                s.StaffId == schedule.StaffId &&
                s.DayOfWeek == dto.DayOfWeek &&
                s.IsActive &&
                dto.StartTime < s.EndTime &&
                dto.EndTime > s.StartTime);

        if (isOverlapping)
        {
            return Conflict(new
            {
                message = "Lịch làm việc bị trùng giờ."
            });
        }

        schedule.DayOfWeek = dto.DayOfWeek;
        schedule.StartTime = dto.StartTime;
        schedule.EndTime = dto.EndTime;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật lịch làm việc thành công."
        });
    }

    // DELETE: api/staff-schedules/{id}
    // Chỉ Admin được vô hiệu hóa lịch.
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeactivateSchedule(int id)
    {
        var schedule = await _context.StaffSchedules
            .FirstOrDefaultAsync(s => s.ScheduleId == id);

        if (schedule == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy lịch làm việc."
            });
        }

        if (!schedule.IsActive)
        {
            return BadRequest(new
            {
                message = "Lịch làm việc đã được vô hiệu hóa."
            });
        }

        // Soft delete: giữ dữ liệu, chỉ chuyển trạng thái.
        schedule.IsActive = false;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã vô hiệu hóa lịch làm việc."
        });
    }
}
