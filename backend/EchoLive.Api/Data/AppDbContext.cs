using EchoLive.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace EchoLive.Api.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        public DbSet<User> Users => Set<User>();
        public DbSet<Conversation> Conversations => Set<Conversation>();
        public DbSet<ConversationMember> ConversationMembers => Set<ConversationMember>();
        public DbSet<Message> Messages => Set<Message>();


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            modelBuilder.Entity<User>().HasIndex(u => u.Username).IsUnique();
            modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();
            modelBuilder.Entity<ConversationMember>()
                .HasKey(m => new { m.ConversationId, m.UserId });
            modelBuilder.Entity<Message>()
                .HasIndex(m => new { m.ConversationId, m.Id });

        }
    }
}