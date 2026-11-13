using System.Security.Claims;
using EchoLive.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EchoLive.Api.Controllers;

[ApiController]
[Route("api/users")]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;

    public UsersController(AppDbContext db)
    {
        _db = db;
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        var userId=int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var user=await _db.Users.FindAsync(userId);

        if(user==null)
        {
            return NotFound();
        }
        
        return Ok(new
        {
            user.Id,
            user.Username,
            user.Email,
            user.ProfileImage
        });
    }
}