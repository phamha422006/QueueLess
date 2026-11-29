
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs;

public class UpdateServiceDto
{
    [Required(ErrorMessage = "Tên dịch vụ không được để trống.")]
    [StringLength(150, ErrorMessage = "Tên dịch vụ không được vượt quá 150 ký tự.")]
    public string Name { get; set; } = string.Empty;

    [StringLength(500, ErrorMessage = "Mô tả không được vượt quá 500 ký tự.")]
    public string? Description { get; set; }

    [Range(1, 1440, ErrorMessage = "Thời lượng phải từ 1 đến 1440 phút.")]
    public int DurationMinutes { get; set; }
}
