namespace EchoLive.Api.Models
{
    public class Message
    {
        public long Id { get; set; }
        public int ConversationId { get; set; }
        public int SenderId { get; set; }
        public string? Content { get; set; }
        public MessageType Type { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? EditedAt { get; set; }
        public DateTime? DeletedAt { get; set; }
        public string? FileName { get; set; }
        public string? StoredFileName { get; set; }
        public long? FileSize { get; set; }
        public Conversation Conversation { get; set; } = null!;
        public User Sender { get; set; } = null!;
    }
}