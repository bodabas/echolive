using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos
{
    public class SetUserRoleRequest
    {
        [Required, RegularExpression("^(Admin|User)$")]
        public string Role { get; set; } = null!;
    }
}