using System.ComponentModel.DataAnnotations;
using EchoLive.Api.Models;

namespace EchoLive.Api.Dtos
{
    public class MessageDto
    {
        public long Id { get; set; }
        public int ConversationId { get; set; }
        public int SenderId { get; set; }
        public string SenderUsername { get; set; }
        public string? Content { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? EditedAt { get; set; }
        public bool IsDeleted { get; set; }
        public MessageType Type { get; set; }
        public string? FileName { get; set; }
        public long? FileSize { get; set; }
    }
}