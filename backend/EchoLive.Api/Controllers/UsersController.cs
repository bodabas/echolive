using System.Security.Claims;
using EchoLive.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using EchoLive.Api.Extensions;
using Microsoft.EntityFrameworkCore;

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
        var userId = User.GetUserId();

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

    [Authorize]
    [HttpGet]
    public async Task<IActionResult> Search([FromQuery] string? search)
    {
        if (string.IsNullOrWhiteSpace(search) || search.Length < 2)
        {
            return Ok(Array.Empty<object>());
        }

        var myId=User.GetUserId();

        var users=await _db.Users
            .Where(u=>u.Id!=myId && u.IsActive && EF.Functions.ILike(u.Username,$"%{search}%"))
            .OrderBy(u=>u.Username)
            .Take(20)
            .Select(u=>new{
                u.Id,
                u.Username,
                u.ProfileImage
            })
            .ToListAsync();

        return Ok(users);

        // Implementation for searching users
        return Ok(Array.Empty<object>());
    }
}