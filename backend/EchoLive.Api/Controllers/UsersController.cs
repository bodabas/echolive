using EchoLive.Api.Dtos;
using EchoLive.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.StaticFiles;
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
    private readonly IWebHostEnvironment _env;
    private readonly PasswordHasher<User> _hasher = new();
    private const long MaxAvatarSize = 2 * 1024 * 1024;
    private static readonly string[] AvatarExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    public UsersController(AppDbContext db, IWebHostEnvironment env)
    {
        _db = db;
        _env = env;
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        var userId = User.GetUserId();

        var user = await _db.Users.FindAsync(userId);

        if (user == null)
        {
            return NotFound();
        }

        return Ok(new
        {
            user.Id,
            user.Username,
            user.Email,
            user.ProfileImage,
            user.CreatedAt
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

        var myId = User.GetUserId();

        var escaped = search.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");

        var users = await _db.Users
            .Where(u => u.Id != myId && u.IsActive && EF.Functions.ILike(u.Username, $"%{escaped}%", "\\"))
            .OrderBy(u => u.Username)
            .Take(20)
            .Select(u => new
            {
                u.Id,
                u.Username,
                u.ProfileImage
            })
            .ToListAsync();

        return Ok(users);
    }

    [Authorize]
    [HttpPut("me/password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await _db.Users.FindAsync(User.GetUserId());
        if (user == null)
            return NotFound();

        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword);
        if (result == PasswordVerificationResult.Failed)
            return BadRequest("Mevcut şifre yanlış.");

        user.PasswordHash = _hasher.HashPassword(user, request.NewPassword);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize]
    [HttpPost("me/avatar")]
    [RequestSizeLimit(MaxAvatarSize + 1024 * 1024)]
    public async Task<IActionResult> UploadAvatar(IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest("Dosya seçilmedi.");
        if (file.Length > MaxAvatarSize)
            return BadRequest("Profil fotoğrafı en fazla 2 MB olabilir.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AvatarExtensions.Contains(extension))
            return BadRequest("Yalnızca JPG, PNG veya WEBP yükleyebilirsin.");

        var user = await _db.Users.FindAsync(User.GetUserId());
        if (user == null)
            return NotFound();

        var folder = Path.Combine(_env.ContentRootPath, "uploads", "avatars");
        Directory.CreateDirectory(folder);
        var storedName = Guid.NewGuid().ToString("N") + extension;

        await using (var stream = System.IO.File.Create(Path.Combine(folder, storedName)))
        {
            await file.CopyToAsync(stream);
        }

        var oldName = user.ProfileImage;
        user.ProfileImage = storedName;
        await _db.SaveChangesAsync();

        if (oldName != null)
            System.IO.File.Delete(Path.Combine(folder, oldName));

        return Ok(new { profileImage = storedName });
    }

    [Authorize]
    [HttpGet("{id:int}/avatar")]
    public async Task<IActionResult> GetAvatar(int id)
    {
        var name = await _db.Users
            .Where(u => u.Id == id)
            .Select(u => u.ProfileImage)
            .FirstOrDefaultAsync();
        if (name == null)
            return NotFound();

        var path = Path.Combine(_env.ContentRootPath, "uploads", "avatars", name);
        if (!System.IO.File.Exists(path))
            return NotFound();

        new FileExtensionContentTypeProvider().TryGetContentType(path, out var contentType);
        return PhysicalFile(path, contentType ?? "application/octet-stream");
    }
}