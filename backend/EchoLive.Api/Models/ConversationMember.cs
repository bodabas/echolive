namespace EchoLive.Api.Models
{
    public class ConversationMember
    {
        public int ConversationId { get; set; }
        public int UserId { get; set; }
        public MemberRole Role { get; set; }
        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
        public long? LastReadMessageId { get; set; }
        public Conversation Conversation { get; set; } = null!;
        public User User { get; set; } = null!;
    }
}