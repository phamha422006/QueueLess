using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QueueLess.Api.DTOs.Auth;
using QueueLess.Api.Models;
using QueueLess.Api.Services;

namespace QueueLess.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<IdentityRole<int>> _roleManager;
    private readonly JwtService _jwtService;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<int>> roleManager,
        JwtService jwtService)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _jwtService = jwtService;
    }

    // POST: api/auth/register
    // Đăng ký tài khoản Customer mới
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var email = dto.Email.Trim();

        // Kiểm tra email đã được sử dụng chưa
        var existingUser = await _userManager.FindByEmailAsync(email);

        if (existingUser != null)
        {
            return BadRequest(new
            {
                message = "Email này đã được sử dụng."
            });
        }

        // Tạo người dùng mới
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FullName = dto.FullName.Trim(),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        // Identity tự động mã hóa mật khẩu trước khi lưu
        var result = await _userManager.CreateAsync(user, dto.Password);

        if (!result.Succeeded)
        {
            return BadRequest(new
            {
                message = "Đăng ký không thành công.",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        // Đảm bảo vai trò Customer đã tồn tại
        const string customerRole = "Customer";

        if (!await _roleManager.RoleExistsAsync(customerRole))
        {
            var roleResult = await _roleManager.CreateAsync(
                new IdentityRole<int>(customerRole));

            if (!roleResult.Succeeded)
            {
                // Xóa tài khoản vừa tạo nếu không tạo được vai trò
                await _userManager.DeleteAsync(user);

                return StatusCode(500, new
                {
                    message = "Không thể tạo vai trò Customer."
                });
            }
        }

        // Gán vai trò Customer cho người dùng
        var addRoleResult = await _userManager.AddToRoleAsync(
            user,
            customerRole);

        if (!addRoleResult.Succeeded)
        {
            await _userManager.DeleteAsync(user);

            return StatusCode(500, new
            {
                message = "Không thể gán vai trò cho tài khoản."
            });
        }

        return Ok(new
        {
            message = "Đăng ký tài khoản thành công.",
            userId = user.Id,
            fullName = user.FullName,
            email = user.Email,
            role = customerRole
        });
    }

    // POST: api/auth/login
    // Đăng nhập và nhận JWT Token
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var email = dto.Email.Trim();

        // Tìm tài khoản theo email
        var user = await _userManager.FindByEmailAsync(email);

        if (user == null)
        {
            return Unauthorized(new
            {
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // Kiểm tra tài khoản có đang hoạt động không
        if (!user.IsActive)
        {
            return Unauthorized(new
            {
                message = "Tài khoản đã bị vô hiệu hóa."
            });
        }

        // Kiểm tra mật khẩu
        var passwordValid = await _userManager.CheckPasswordAsync(
            user,
            dto.Password);

        if (!passwordValid)
        {
            return Unauthorized(new
            {
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // Lấy các vai trò của người dùng
        var roles = await _userManager.GetRolesAsync(user);

        // Tạo JWT Token
        var token = _jwtService.GenerateToken(user, roles);

        var expiryMinutes = int.Parse(
            HttpContext.RequestServices
                .GetRequiredService<IConfiguration>()["Jwt:ExpiryMinutes"]!);

        return Ok(new
        {
            message = "Đăng nhập thành công.",
            userId = user.Id,
            fullName = user.FullName,
            email = user.Email,
            roles,
            token,
            expiresIn = expiryMinutes * 60
        });
    }

    // GET: api/auth/me
// Lấy thông tin người dùng hiện đang đăng nhập
[Authorize]
[HttpGet("me")]
public async Task<IActionResult> GetCurrentUser()
{
    // Lấy User ID từ JWT Token
    var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrEmpty(userId))
    {
        return Unauthorized(new
        {
            message = "Token không hợp lệ."
        });
    }

    // Tìm tài khoản trong database
    var user = await _userManager.FindByIdAsync(userId);

    if (user == null || !user.IsActive)
    {
        return Unauthorized(new
        {
            message = "Tài khoản không tồn tại hoặc đã bị vô hiệu hóa."
        });
    }

    // Lấy vai trò hiện tại của tài khoản
    var roles = await _userManager.GetRolesAsync(user);

    return Ok(new
    {
        userId = user.Id,
        fullName = user.FullName,
        email = user.Email,
        roles
    });
}
}
