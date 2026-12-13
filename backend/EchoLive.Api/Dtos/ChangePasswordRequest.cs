using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos
{
    public class ChangePasswordRequest
    {
        [Required]
        public string CurrentPassword { get; set; } = null!;

        [Required, MinLength(8)]
        public string NewPassword { get; set; } = null!;
    }
}