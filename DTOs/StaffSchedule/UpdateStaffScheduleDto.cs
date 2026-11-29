using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.StaffSchedule;

public class UpdateStaffScheduleDto
{
    // Ngày làm việc trong tuần
    [Range(0, 6, ErrorMessage = "DayOfWeek phải từ 0 đến 6.")]
    public byte DayOfWeek { get; set; }

    // Giờ bắt đầu
    [Required]
    public TimeOnly StartTime { get; set; }

    // Giờ kết thúc
    [Required]
    public TimeOnly EndTime { get; set; }
}