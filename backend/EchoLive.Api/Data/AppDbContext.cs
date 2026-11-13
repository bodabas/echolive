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

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            modelBuilder.Entity<User>().HasIndex(u=> u.Username).IsUnique();
            modelBuilder.Entity<User>().HasIndex(u=> u.Email).IsUnique();

        }
    }
}