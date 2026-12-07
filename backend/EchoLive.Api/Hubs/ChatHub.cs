using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace EchoLive.Api.Hubs;

[Authorize]
public class ChatHub:Hub
{
    
}