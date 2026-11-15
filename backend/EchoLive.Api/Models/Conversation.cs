namespace EchoLive.Api.Models
{
    public class Conversation
    {
        public int Id { get; set; }
        public ConversationType Type { get; set; }
        public string? Name { get; set; }
        public int? CreatedById { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public List<ConversationMember> Members { get; set; } = new();
        public List<Message> Messages { get; set; } = new();
    }
}