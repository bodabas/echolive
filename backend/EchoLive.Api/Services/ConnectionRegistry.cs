using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace EchoLive.Api.Services;

public class ConnectionRegistry
{
    private readonly ConcurrentDictionary<string, HubCallerContext> _connections = new();

    public void Add(HubCallerContext context)
    {
        _connections[context.ConnectionId] = context;
    }

    public void Remove(string connectionId)
    {
        _connections.TryRemove(connectionId, out _);
    }

    public void AbortUser(int userId)
    {
        var id = userId.ToString();
        foreach (var context in _connections.Values)
        {
            if (context.UserIdentifier == id)
                context.Abort();
        }
    }
}