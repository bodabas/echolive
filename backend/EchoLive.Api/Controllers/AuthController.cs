using EchoLive.Api.Data;
using EchoLive.Api.Dtos;
using EchoLive.Api.Models;
using EchoLive.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EchoLive.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly TokenService _tokenService;
    private readonly PasswordHasher<User> _hasher = new();

    public AuthController(AppDbContext db, TokenService tokenService)
    {
        _db = db;
        _tokenService = tokenService;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var exists = await _db.Users.AnyAsync(u =>
            u.Email == request.Email || u.Username == request.Username);

        if (exists)
        {
            return Conflict("Bu e-posta veya kullanıcı adı zaten kullanılıyor.");
        }

        var user = new User
        {
            Username = request.Username,
            Email = request.Email
        };
        user.PasswordHash = _hasher.HashPassword(user, request.Password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new AuthResponse
        {
            Token = _tokenService.CreateToken(user),
            UserId = user.Id,
            Username = user.Username,
            Role = user.Role
        });
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == request.Email);

        if (user == null)
        {
            return Unauthorized("Geçersiz e-posta veya şifre.");
        }

        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);

        if (result == PasswordVerificationResult.Failed)
        {
            return Unauthorized("Geçersiz e-posta veya şifre.");
        }

        if (!user.IsActive)
        {
            return StatusCode(403, "Hesabınız devre dışı bırakılmış.");
        }

        return Ok(new AuthResponse
        {
            Token = _tokenService.CreateToken(user),
            UserId = user.Id,
            Username = user.Username,
            Role = user.Role,
            ProfileImage = user.ProfileImage
        });
    }
}
