
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QueueLess.Api.Data;
using QueueLess.Api.DTOs;
using QueueLess.Api.Models;

namespace QueueLess.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
public class ServicesController : ControllerBase
{
    private readonly AppDbContext _context;

    // Inject AppDbContext để Controller làm việc với database
    public ServicesController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/services
    // Mọi người đều có thể xem danh sách dịch vụ
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ServiceResponseDto>>> GetServices()
    {
        var services = await _context.Services
            .AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.Name)
            .Select(s => new ServiceResponseDto
            {
                ServiceId = s.ServiceId,
                Name = s.Name,
                Description = s.Description,
                DurationMinutes = s.DurationMinutes,
                IsActive = s.IsActive,
                CreatedAt = s.CreatedAt
            })
            .ToListAsync();

        return Ok(services);
    }

    // GET: api/services/1
    // Mọi người đều có thể xem chi tiết dịch vụ
    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ServiceResponseDto>> GetService(int id)
    {
        var service = await _context.Services
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.ServiceId == id && s.IsActive);

        if (service == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy dịch vụ."
            });
        }

        return Ok(ToResponseDto(service));
    }

    // POST: api/services
    // Chỉ Admin mới được tạo dịch vụ
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<ServiceResponseDto>> CreateService(
        CreateServiceDto dto)
    {
        var service = new Service
        {
            Name = dto.Name.Trim(),
            Description = dto.Description?.Trim(),
            DurationMinutes = dto.DurationMinutes,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        _context.Services.Add(service);
        await _context.SaveChangesAsync();

        var response = ToResponseDto(service);

        return CreatedAtAction(
            nameof(GetService),
            new { id = service.ServiceId },
            response);
    }

    // PUT: api/services/1
    // Chỉ Admin mới được cập nhật dịch vụ
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ServiceResponseDto>> UpdateService(
        int id,
        UpdateServiceDto dto)
    {
        var service = await _context.Services
            .FirstOrDefaultAsync(s => s.ServiceId == id && s.IsActive);

        if (service == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy dịch vụ."
            });
        }

        service.Name = dto.Name.Trim();
        service.Description = dto.Description?.Trim();
        service.DurationMinutes = dto.DurationMinutes;

        await _context.SaveChangesAsync();

        return Ok(ToResponseDto(service));
    }

    // DELETE: api/services/1
    // Chỉ Admin mới được ngừng hoạt động dịch vụ
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteService(int id)
    {
        var service = await _context.Services
            .FirstOrDefaultAsync(s => s.ServiceId == id && s.IsActive);

        if (service == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy dịch vụ."
            });
        }

        // Không xóa bản ghi khỏi database
        // Chỉ chuyển trạng thái IsActive thành false
        service.IsActive = false;

        await _context.SaveChangesAsync();

        return NoContent();
    }

    // Chuyển Model Service thành DTO trả về
    private static ServiceResponseDto ToResponseDto(Service service)
    {
        return new ServiceResponseDto
        {
            ServiceId = service.ServiceId,
            Name = service.Name,
            Description = service.Description,
            DurationMinutes = service.DurationMinutes,
            IsActive = service.IsActive,
            CreatedAt = service.CreatedAt
        };
    }
}
