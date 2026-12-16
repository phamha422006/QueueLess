using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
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
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly JwtService _jwtService;
    private readonly IConfiguration _configuration;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<int>> roleManager,
        SignInManager<ApplicationUser> signInManager,
        JwtService jwtService,
        IConfiguration configuration)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _signInManager = signInManager;
        _jwtService = jwtService;
        _configuration = configuration;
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

        // Đảm bảo vai trò Customer đã tồn tại
        const string customerRole = "Customer";

        if (!await _roleManager.RoleExistsAsync(customerRole))
        {
            return StatusCode(500, new
            {
                message = "Vai trò Customer chưa được khởi tạo."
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

        // Identity tự động hash mật khẩu trước khi lưu
        var result = await _userManager.CreateAsync(
            user,
            dto.Password);

        if (!result.Succeeded)
        {
            return BadRequest(new
            {
                message = "Đăng ký không thành công.",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        // Gán vai trò Customer
        var addRoleResult = await _userManager.AddToRoleAsync(
            user,
            customerRole);

        if (!addRoleResult.Succeeded)
        {
            // Xóa tài khoản nếu không thể gán vai trò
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

        // Kiểm tra tài khoản có đang bị khóa không
        if (await _userManager.IsLockedOutAsync(user))
        {
            return Unauthorized(new
            {
                message = "Tài khoản đang bị khóa tạm thời. Vui lòng thử lại sau."
            });
        }

        // Kiểm tra mật khẩu và ghi nhận số lần đăng nhập sai
        var signInResult = await _signInManager.CheckPasswordSignInAsync(
            user,
            dto.Password,
            lockoutOnFailure: true);

        if (signInResult.IsLockedOut)
        {
            return Unauthorized(new
            {
                message = "Tài khoản đã bị khóa tạm thời do đăng nhập sai nhiều lần."
            });
        }

        if (!signInResult.Succeeded)
        {
            return Unauthorized(new
            {
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // Lấy vai trò hiện tại của người dùng
        var roles = await _userManager.GetRolesAsync(user);

        // Tạo JWT Token
        var token = _jwtService.GenerateToken(user, roles);

        var expiryMinutes = int.Parse(
            _configuration["Jwt:ExpiryMinutes"]!);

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