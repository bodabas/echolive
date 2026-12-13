using EchoLive.Api.Data;
using EchoLive.Api.Extensions;
using EchoLive.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace EchoLive.Api.Hubs;

[Authorize]
public class ChatHub : Hub
{
    private readonly PresenceTracker _presence;
    private readonly AppDbContext _db;
    private readonly ConnectionRegistry _connections;

    public ChatHub(PresenceTracker presence, AppDbContext db, ConnectionRegistry connections)
    {
        _db = db;
        _presence = presence;
        _connections = connections;
    }

    private Task<List<int>> GetContactIds(int userId)
    {
        return _db.ConversationMembers
            .Where(m => m.UserId != userId && m.Conversation.Members.Any(x => x.UserId == userId))
            .Select(m => m.UserId)
            .Distinct()
            .ToListAsync();

    }

    public override async Task OnConnectedAsync()
    {
        _connections.Add(Context);
        var userId = Context.User!.GetUserId();


        if (_presence.UserConnected(userId))
        {
            var contacts = await GetContactIds(userId);
            await Clients.Users(contacts.Select(id => id.ToString())).SendAsync("UserOnline", userId);
        }

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _connections.Remove(Context.ConnectionId);
        var userId = Context.User!.GetUserId();

        if (_presence.UserDisconnected(userId))
        {
            var lastSeen = DateTime.UtcNow;
            await _db.Users.Where(u => u.Id == userId).ExecuteUpdateAsync(s => s.SetProperty(u => u.LastSeen, lastSeen));

            var contacts = await GetContactIds(userId);
            await Clients.Users(contacts.Select(id => id.ToString())).SendAsync("UserOffline", new { userId, lastSeen });
        }

        await base.OnDisconnectedAsync(exception);
    }

    public async Task<List<int>> GetOnlineContacts()
    {

        var contacts = await GetContactIds(Context.User!.GetUserId());
        return contacts.Where(_presence.IsOnline).ToList();
    }

    public async Task Typing(int conversationId)
    {
        var userId = Context.User!.GetUserId();

        var memberIds = await _db.ConversationMembers
            .Where(m => m.ConversationId == conversationId)
            .Select(m => m.UserId)
            .ToListAsync();

        if (!memberIds.Contains(userId))
            return;

        var others = memberIds.Where(id => id != userId).Select(id => id.ToString());

        await Clients.Users(others).SendAsync("UserTyping", new
        {
            conversationId,
            userId,
            username = Context.User!.Identity!.Name
        });
    }
}