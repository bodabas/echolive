using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos
{
    public class LoginRequest
    {
        [Required]
        public string Email { get; set; } = null!;

        [Required]
        public string Password { get; set; } = null!;
    }
}