
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using QueueLess.Api.DTOs.Staff;
using QueueLess.Api.Models;

namespace QueueLess.Api.Controllers;

[ApiController]
[Route("api/staff")]
[Authorize(Roles = "Admin")]
public class StaffController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;

    public StaffController(UserManager<ApplicationUser> userManager)
    {
        _userManager = userManager;
    }

    // POST: api/staff
    // Admin tạo tài khoản nhân viên
    [HttpPost]
    public async Task<IActionResult> CreateStaff(CreateStaffDto dto)
    {
        var existingUser = await _userManager.FindByEmailAsync(dto.Email);

        if (existingUser != null)
        {
            return Conflict(new
            {
                message = "Email này đã được sử dụng."
            });
        }

        var staff = new ApplicationUser
        {
            UserName = dto.Email,
            Email = dto.Email,
            FullName = dto.FullName,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        // Identity tự động mã hóa mật khẩu trước khi lưu
        var createResult = await _userManager.CreateAsync(
            staff,
            dto.Password
        );

        if (!createResult.Succeeded)
        {
            return BadRequest(new
            {
                message = "Không thể tạo tài khoản nhân viên.",
                errors = createResult.Errors.Select(e => e.Description)
            });
        }

        // Gán quyền Staff
        var roleResult = await _userManager.AddToRoleAsync(staff, "Staff");

        if (!roleResult.Succeeded)
        {
            await _userManager.DeleteAsync(staff);

            return StatusCode(500, new
            {
                message = "Không thể gán quyền Staff cho tài khoản."
            });
        }

        var response = new StaffResponseDto
        {
            StaffId = staff.Id,
            FullName = staff.FullName,
            Email = staff.Email!,
            IsActive = staff.IsActive,
            CreatedAt = staff.CreatedAt
        };

        return CreatedAtAction(
            nameof(GetStaffById),
            new { id = staff.Id },
            response
        );
    }

    // GET: api/staff
    // Admin xem danh sách nhân viên
    [HttpGet]
    public async Task<IActionResult> GetAllStaff()
    {
        var staffUsers = await _userManager.GetUsersInRoleAsync("Staff");

        var response = staffUsers.Select(staff => new StaffResponseDto
        {
            StaffId = staff.Id,
            FullName = staff.FullName,
            Email = staff.Email ?? string.Empty,
            IsActive = staff.IsActive,
            CreatedAt = staff.CreatedAt
        }).ToList();

        return Ok(response);
    }

    // GET: api/staff/{id}
    // Admin xem chi tiết nhân viên
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetStaffById(int id)
    {
        var staff = await _userManager.FindByIdAsync(id.ToString());

        if (staff == null ||
            !await _userManager.IsInRoleAsync(staff, "Staff"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy nhân viên."
            });
        }

        var response = new StaffResponseDto
        {
            StaffId = staff.Id,
            FullName = staff.FullName,
            Email = staff.Email ?? string.Empty,
            IsActive = staff.IsActive,
            CreatedAt = staff.CreatedAt
        };

        return Ok(response);
    }

    // PUT: api/staff/{id}
    // Admin cập nhật họ tên và email nhân viên
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateStaff(int id, UpdateStaffDto dto)
    {
        var staff = await _userManager.FindByIdAsync(id.ToString());

        // Chỉ cho phép cập nhật tài khoản có role Staff
        if (staff == null ||
            !await _userManager.IsInRoleAsync(staff, "Staff"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy nhân viên."
            });
        }

        // Kiểm tra email mới có thuộc tài khoản khác không
        var existingUser = await _userManager.FindByEmailAsync(dto.Email);

        if (existingUser != null && existingUser.Id != staff.Id)
        {
            return Conflict(new
            {
                message = "Email này đã được sử dụng."
            });
        }

        staff.FullName = dto.FullName;
        staff.Email = dto.Email;
        staff.UserName = dto.Email;

        // Cập nhật thông tin bằng Identity
        var updateResult = await _userManager.UpdateAsync(staff);

        if (!updateResult.Succeeded)
        {
            return BadRequest(new
            {
                message = "Không thể cập nhật thông tin nhân viên.",
                errors = updateResult.Errors.Select(e => e.Description)
            });
        }

        return Ok(new StaffResponseDto
        {
            StaffId = staff.Id,
            FullName = staff.FullName,
            Email = staff.Email!,
            IsActive = staff.IsActive,
            CreatedAt = staff.CreatedAt
        });
    }

    // PATCH: api/staff/{id}/status
    // Admin kích hoạt hoặc vô hiệu hóa tài khoản nhân viên
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStaffStatus(
        int id,
        [FromQuery] bool isActive)
    {
        var staff = await _userManager.FindByIdAsync(id.ToString());

        if (staff == null ||
            !await _userManager.IsInRoleAsync(staff, "Staff"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy nhân viên."
            });
        }

        staff.IsActive = isActive;

        var updateResult = await _userManager.UpdateAsync(staff);

        if (!updateResult.Succeeded)
        {
            return BadRequest(new
            {
                message = "Không thể cập nhật trạng thái nhân viên.",
                errors = updateResult.Errors.Select(e => e.Description)
            });
        }

        return Ok(new
        {
            message = isActive
                ? "Đã kích hoạt tài khoản nhân viên."
                : "Đã vô hiệu hóa tài khoản nhân viên.",
            staffId = staff.Id,
            isActive = staff.IsActive
        });
    }
}
