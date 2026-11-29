
using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.Appointments;

public class UpdateAppointmentStatusDto
{
    // Trạng thái mới của lịch hẹn.
    [Required(ErrorMessage = "Trạng thái không được để trống.")]
    public string Status { get; set; } = string.Empty;
}
