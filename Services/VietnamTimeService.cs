
namespace QueueLess.Api.Services;

public class VietnamTimeService
{
    private readonly TimeZoneInfo _timeZone;

    public VietnamTimeService()
    {
        // Múi giờ Việt Nam (UTC+7).
        // Tên múi giờ này sử dụng trên Windows.
        _timeZone = TimeZoneInfo.FindSystemTimeZoneById(
            "SE Asia Standard Time");
    }

    // Chuyển thời gian UTC sang giờ Việt Nam.
    public DateTime ToVietnamTime(DateTime utcDateTime)
    {
        var utc = DateTime.SpecifyKind(
            utcDateTime,
            DateTimeKind.Utc);

        return TimeZoneInfo.ConvertTimeFromUtc(
            utc,
            _timeZone);
    }

    // Chuyển giờ Việt Nam sang UTC.
    public DateTime ToUtc(DateTime vietnamDateTime)
    {
        var localTime = DateTime.SpecifyKind(
            vietnamDateTime,
            DateTimeKind.Unspecified);

        return TimeZoneInfo.ConvertTimeToUtc(
            localTime,
            _timeZone);
    }
}
