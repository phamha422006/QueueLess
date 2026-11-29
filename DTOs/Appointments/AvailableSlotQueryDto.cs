
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.Appointments;

public class AvailableSlotQueryDto
{
    // Dịch vụ Customer muốn đặt.
    [Range(1, int.MaxValue,
        ErrorMessage = "ServiceId không hợp lệ.")]
    public int ServiceId { get; set; }

    // Ngày muốn đặt lịch.
    [Required(ErrorMessage = "Ngày đặt lịch không được để trống.")]
    public DateOnly Date { get; set; }

    // Có thể lọc theo một nhân viên cụ thể.
    public int? StaffId { get; set; }
}
