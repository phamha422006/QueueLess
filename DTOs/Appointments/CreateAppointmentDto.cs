
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.Appointments;

public class CreateAppointmentDto
{
    // ID dịch vụ mà khách hàng muốn đặt.
    [Range(1, int.MaxValue, ErrorMessage = "ServiceId không hợp lệ.")]
    public int ServiceId { get; set; }

    // ID nhân viên mà khách hàng muốn đặt lịch.
    [Range(1, int.MaxValue, ErrorMessage = "StaffId không hợp lệ.")]
    public int StaffId { get; set; }

    // Thời gian bắt đầu lịch hẹn.
    [Required(ErrorMessage = "Thời gian bắt đầu không được để trống.")]
    public DateTime StartAt { get; set; }

    // Ghi chú của khách hàng (không bắt buộc).
    [StringLength(500, ErrorMessage = "Ghi chú tối đa 500 ký tự.")]
    public string? Notes { get; set; }
}
