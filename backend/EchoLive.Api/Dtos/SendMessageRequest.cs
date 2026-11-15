using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos
{
    public class SendMessageRequest
    {
        [Required, StringLength(4000, MinimumLength = 1)]
        public string Content { get; set; }
    }
}