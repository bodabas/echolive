namespace EchoLive.Api.Services;

public class PresenceTracker
{
    private readonly Dictionary<int, int> _connections = new();
    private readonly object _lock = new();

    public bool UserConnected(int userId)
    {
        lock (_lock)
        {
            _connections.TryGetValue(userId, out var count);
            _connections[userId] = count + 1;
            return count == 0;
        }
    }

    public bool UserDisconnected(int userId)
    {
        lock (_lock)
        {
            if (!_connections.TryGetValue(userId, out var count))
                return false;

            if (count <= 1)
            {
                _connections.Remove(userId);
                return true;
            }
            else
            {
                _connections[userId] = count - 1;
                return false;
            }
        }
    }

    public bool IsOnline(int userId)
    {
        lock (_lock)
        {
            return _connections.ContainsKey(userId);
        }
    }

    public int OnlineCount()
    {
        lock (_lock)
        {
            return _connections.Count;
        }
    }
}