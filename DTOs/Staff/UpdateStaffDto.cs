
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.Staff;

public class UpdateStaffDto
{
    // Họ tên mới của nhân viên
    [Required(ErrorMessage = "Họ tên không được để trống.")]
    [StringLength(100, ErrorMessage = "Họ tên tối đa 100 ký tự.")]
    public string FullName { get; set; } = string.Empty;

    // Email mới của nhân viên
    [Required(ErrorMessage = "Email không được để trống.")]
    [EmailAddress(ErrorMessage = "Email không hợp lệ.")]
    public string Email { get; set; } = string.Empty;
}
