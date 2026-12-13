namespace EchoLive.Api.Extensions;

public static class StringExtensions
{
    public static string EscapeLike(this string value)
    {
        return value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
    }
}