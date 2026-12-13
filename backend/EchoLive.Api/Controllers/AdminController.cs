using EchoLive.Api.Data;
using EchoLive.Api.Dtos;
using EchoLive.Api.Extensions;
using EchoLive.Api.Hubs;
using EchoLive.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace EchoLive.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PresenceTracker _presence;
    private readonly ConnectionRegistry _connections;
    private readonly IHubContext<ChatHub> _hub;

    public AdminController(AppDbContext db, PresenceTracker presence,
        ConnectionRegistry connections, IHubContext<ChatHub> hub)
    {
        _db = db;
        _presence = presence;
        _connections = connections;
        _hub = hub;
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var today = DateTime.UtcNow.Date;

        return Ok(new
        {
            TotalUsers = await _db.Users.CountAsync(),
            ActiveUsers = await _db.Users.CountAsync(u => u.IsActive),
            OnlineUsers = _presence.OnlineCount(),
            Conversations = await _db.Conversations.CountAsync(),
            Messages = await _db.Messages.CountAsync(m => m.DeletedAt == null),
            MessagesToday = await _db.Messages.CountAsync(m => m.CreatedAt >= today)
        });
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers([FromQuery] string? search)
    {
        var query = _db.Users.AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var escaped = search.Trim().EscapeLike();
            query = query.Where(u =>
                EF.Functions.ILike(u.Username, $"%{escaped}%", "\\") ||
                EF.Functions.ILike(u.Email, $"%{escaped}%", "\\"));
        }

        var users = await query
            .OrderBy(u => u.Id)
            .Take(100)
            .Select(u => new { u.Id, u.Username, u.Email, u.Role, u.IsActive, u.CreatedAt, u.LastSeen, u.ProfileImage })
            .ToListAsync();

        return Ok(users.Select(u => new
        {
            u.Id, u.Username, u.Email, u.Role, u.IsActive, u.CreatedAt, u.LastSeen, u.ProfileImage,
            IsOnline = _presence.IsOnline(u.Id)
        }));
    }

    [HttpPut("users/{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, SetUserStatusRequest request)
    {
        if (id == User.GetUserId())
            return BadRequest("Kendi hesabını devre dışı bırakamazsın.");

        var user = await _db.Users.FindAsync(id);
        if (user == null)
            return NotFound();

        user.IsActive = request.IsActive;
        await _db.SaveChangesAsync();

        if (!request.IsActive)
        {
            await _hub.Clients.User(id.ToString()).SendAsync("AccountDisabled");
            _connections.AbortUser(id);
        }

        return NoContent();
    }

    [HttpPut("users/{id:int}/role")]
    public async Task<IActionResult> SetRole(int id, SetUserRoleRequest request)
    {
        if (id == User.GetUserId())
            return BadRequest("Kendi rolünü değiştiremezsin.");

        var user = await _db.Users.FindAsync(id);
        if (user == null)
            return NotFound();

        user.Role = request.Role;
        await _db.SaveChangesAsync();
        return NoContent();
    }
}