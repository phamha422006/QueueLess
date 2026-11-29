
namespace QueueLess.Api.DTOs.Staff;

public class StaffResponseDto
{
    // ID tài khoản nhân viên
    public int StaffId { get; set; }

    // Họ tên nhân viên
    public string FullName { get; set; } = string.Empty;

    // Email đăng nhập
    public string Email { get; set; } = string.Empty;

    // Trạng thái tài khoản
    public bool IsActive { get; set; }

    // Ngày tạo tài khoản
    public DateTime CreatedAt { get; set; }
}
