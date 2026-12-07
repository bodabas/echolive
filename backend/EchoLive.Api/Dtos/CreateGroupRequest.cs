using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos;

public class CreateGroupRequest
{
    [Required, MaxLength(100)]
    public string Name { get; set; } = "";
    [Required]
    public List<int> UserIds { get; set; } = new();
}