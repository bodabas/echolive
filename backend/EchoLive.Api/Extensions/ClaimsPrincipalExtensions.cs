using System.Security.Claims;

namespace EchoLive.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static int GetUserId(this ClaimsPrincipal user)
    {  
        return int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
    }   
}