
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs;

public class CreateServiceDto
{
    // Tên dịch vụ là bắt buộc, tối đa 150 ký tự
    [Required(ErrorMessage = "Tên dịch vụ không được để trống.")]
    [StringLength(150, ErrorMessage = "Tên dịch vụ không được vượt quá 150 ký tự.")]
    public string Name { get; set; } = string.Empty;

    // Mô tả không bắt buộc, tối đa 500 ký tự
    [StringLength(500, ErrorMessage = "Mô tả không được vượt quá 500 ký tự.")]
    public string? Description { get; set; }

    // Thời lượng phải lớn hơn 0 và tối đa 1440 phút
    [Range(1, 1440, ErrorMessage = "Thời lượng phải từ 1 đến 1440 phút.")]
    public int DurationMinutes { get; set; }
}
