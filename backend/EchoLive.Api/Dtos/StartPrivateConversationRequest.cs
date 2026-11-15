using System.ComponentModel.DataAnnotations;

namespace EchoLive.Api.Dtos
{
    public class StartPrivateConversationRequest
    {
        public int UserId { get; set; }
    }
}