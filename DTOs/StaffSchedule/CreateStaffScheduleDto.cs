using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs.StaffSchedule;

public class CreateStaffScheduleDto
{
    [Required(ErrorMessage = "StaffId không được để trống.")]
    [Range(1, int.MaxValue, ErrorMessage = "StaffId không hợp lệ.")]
    public int StaffId { get; set; }

    // 0 = Chủ nhật, 1 = Thứ hai, ..., 6 = Thứ bảy
    [Range(0, 6, ErrorMessage = "DayOfWeek phải từ 0 đến 6.")]
    public byte DayOfWeek { get; set; }

    [Required]
    public TimeOnly StartTime { get; set; }

    [Required]
    public TimeOnly EndTime { get; set; }
}