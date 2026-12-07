using EchoLive.Api.Data;
using EchoLive.Api.Extensions;
using EchoLive.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace EchoLive.Api.Hubs;

[Authorize]
public class ChatHub:Hub
{
    private readonly PresenceTracker _presence;
    private readonly AppDbContext _db;

    public ChatHub(PresenceTracker presence, AppDbContext db)
    {
        _db=db;
        _presence=presence;
    }

    private Task<List<int>> GetContactIds(int userId)
    {
        return _db.ConversationMembers
            .Where(m=>m.UserId!=userId && m.Conversation.Members.Any(x=>x.UserId==userId))
            .Select(m=>m.UserId)
            .Distinct()
            .ToListAsync();
            
    }

    public override async Task OnConnectedAsync()
    {
        var userId=Context.User!.GetUserId();


        if(_presence.UserConnected(userId))
        {
            var contacts=await GetContactIds(userId);
            await Clients.Users(contacts.Select(id=>id.ToString())).SendAsync("UserOnline",userId);
        }

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userId=Context.User!.GetUserId();

        if(_presence.UserDisconnected(userId))
        {
            var lastSeen=DateTime.UtcNow;
            await _db.Users.Where(u=>u.Id==userId).ExecuteUpdateAsync(s=>s.SetProperty(u=>u.LastSeen,lastSeen));

            var contacts=await GetContactIds(userId);
            await Clients.Users(contacts.Select(id=>id.ToString())).SendAsync("UserOffline",new {userId,lastSeen});
        }

        await base.OnDisconnectedAsync(exception);
    }

    public async Task<List<int>> GetOnlineContacts()
    {
        
        var contacts=await GetContactIds(Context.User!.GetUserId());
        return contacts.Where(_presence.IsOnline).ToList();
    }
}