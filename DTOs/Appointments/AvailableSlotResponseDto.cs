namespace QueueLess.Api.DTOs.Appointments;

public class AvailableSlotResponseDto
{
    public int StaffId { get; set; }

    public string StaffName { get; set; } = string.Empty;

    public DateTime StartAt { get; set; }

    public DateTime EndAt { get; set; }
}