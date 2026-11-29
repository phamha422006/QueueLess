namespace QueueLess.Api.DTOs.StaffSchedule;

public class StaffScheduleResponseDto
{
    public int ScheduleId { get; set; }

    public int StaffId { get; set; }

    public string StaffName { get; set; } = string.Empty;

    public byte DayOfWeek { get; set; }

    public TimeOnly StartTime { get; set; }

    public TimeOnly EndTime { get; set; }

    public bool IsActive { get; set; }
}