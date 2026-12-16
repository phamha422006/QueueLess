
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using QueueLess.Api.Models;

namespace QueueLess.Api.Controllers;

[ApiController]
[Route("api/customers")]
[Authorize(Roles = "Admin")]
public class CustomerController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;

    public CustomerController(UserManager<ApplicationUser> userManager)
    {
        _userManager = userManager;
    }

    // GET: api/customers
    // Admin xem danh sách khách hàng
    [HttpGet]
    public async Task<IActionResult> GetAllCustomers()
    {
        var customers = await _userManager.GetUsersInRoleAsync("Customer");

        var response = customers.Select(customer => new
        {
            customer.Id,
            customer.FullName,
            customer.Email,
            customer.IsActive,
            customer.CreatedAt
        }).ToList();

        return Ok(response);
    }

    // GET: api/customers/{id}
    // Admin xem thông tin một khách hàng
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCustomerById(int id)
    {
        var customer = await _userManager.FindByIdAsync(id.ToString());

        if (customer == null ||
            !await _userManager.IsInRoleAsync(customer, "Customer"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy khách hàng."
            });
        }

        return Ok(new
        {
            customer.Id,
            customer.FullName,
            customer.Email,
            customer.IsActive,
            customer.CreatedAt
        });
    }

    // PATCH: api/customers/{id}/status?isActive=false
    // Admin kích hoạt hoặc vô hiệu hóa tài khoản Customer
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateCustomerStatus(
        int id,
        [FromQuery] bool isActive)
    {
        var customer = await _userManager.FindByIdAsync(id.ToString());

        if (customer == null ||
            !await _userManager.IsInRoleAsync(customer, "Customer"))
        {
            return NotFound(new
            {
                message = "Không tìm thấy khách hàng."
            });
        }

        customer.IsActive = isActive;

        var updateResult = await _userManager.UpdateAsync(customer);

        if (!updateResult.Succeeded)
        {
            return BadRequest(new
            {
                message = "Không thể cập nhật trạng thái khách hàng.",
                errors = updateResult.Errors.Select(e => e.Description)
            });
        }

        // Thu hồi các phiên đăng nhập cũ bằng cách cập nhật SecurityStamp.
        // API /me cũng kiểm tra IsActive trong database.
        await _userManager.UpdateSecurityStampAsync(customer);

        return Ok(new
        {
            message = isActive
                ? "Đã kích hoạt tài khoản khách hàng."
                : "Đã vô hiệu hóa tài khoản khách hàng.",
            customerId = customer.Id,
            isActive = customer.IsActive
        });
    }
}
