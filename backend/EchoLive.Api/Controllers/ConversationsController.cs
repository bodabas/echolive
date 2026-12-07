using EchoLive.Api.Data;
using EchoLive.Api.Dtos;
using EchoLive.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using EchoLive.Api.Extensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.SignalR;
using EchoLive.Api.Hubs;

namespace EchoLive.Api.Controllers;

[ApiController]
[Route("api/conversations")]
[Authorize]
public class ConversationsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IHubContext<ChatHub> _hub;

    public ConversationsController(AppDbContext db,IHubContext<ChatHub> hub)
    {
        _db = db;
        _hub = hub;
    }

    [HttpPost("private")]
    public async Task<IActionResult> StartPrivate(StartPrivateConversationRequest request)
    {
        var myId = User.GetUserId();

        if (myId == request.UserId)
        {
            return BadRequest("Kendinle sohbet başlatamazsın.");
        }

        var otherExists = await _db.Users.AnyAsync(u=>u.Id==request.UserId && u.IsActive);

        if (!otherExists)
        {
            return NotFound();
        }

        var existing=await _db.Conversations
            .Where(c=>c.Type==ConversationType.Private 
            && c.Members.Any(m=>m.UserId==myId)
            && c.Members.Any(m=>m.UserId==request.UserId))
            .FirstOrDefaultAsync();
        
        if(existing!=null)
        {
            return Ok(new {existing.Id});
        }

        var conversation=new Conversation
        {
            Type=ConversationType.Private,
            CreatedById=myId
        };
        conversation.Members.Add(new ConversationMember{UserId=myId});
        conversation.Members.Add(new ConversationMember{UserId=request.UserId});

        _db.Conversations.Add(conversation);
        await _db.SaveChangesAsync();

        return Ok(new {conversation.Id});
            
    }

    [HttpPost("group")]
    public async Task<IActionResult> CreateGroup(CreateGroupRequest request)
    {
        var myId = User.GetUserId();

        var name = request.Name.Trim();
        if (name.Length == 0)
            return BadRequest("Grup adı boş olamaz.");

        var otherIds = request.UserIds.Where(id => id != myId).Distinct().ToList();
        if (otherIds.Count == 0)
            return BadRequest("En az bir üye seçmelisin.");
        if (otherIds.Count > 49)
            return BadRequest("Bir grupta en fazla 50 kişi olabilir.");

        // Seçilen kullanıcıların hepsi gerçekten var ve aktif mi?
        var validCount = await _db.Users.CountAsync(u => otherIds.Contains(u.Id) && u.IsActive);
        if (validCount != otherIds.Count)
            return BadRequest("Geçersiz kullanıcı seçildi.");

        var conversation = new Conversation
        {
            Type = ConversationType.Group,
            Name = name,
            CreatedById = myId
        };

        conversation.Members.Add(new ConversationMember { UserId = myId, Role = MemberRole.Admin });
        foreach (var id in otherIds)
            conversation.Members.Add(new ConversationMember { UserId = id, Role = MemberRole.Member });

        _db.Conversations.Add(conversation);
        await _db.SaveChangesAsync();

        var memberIds = conversation.Members.Select(m => m.UserId.ToString()).ToList();
        await _hub.Clients.Users(memberIds).SendAsync("ConversationCreated", conversation.Id);

        return Ok(new { conversation.Id });
    }

    [HttpGet]
    public async Task<IActionResult> GetMine()
    {
        var myId = User.GetUserId();

        var conversations=await _db.Conversations
            .Where(c=>c.Members.Any(m=>m.UserId==myId))
            .Select(c=>new{
                c.Id,
                c.Name,
                c.CreatedAt,
                IsGroup=c.Type==ConversationType.Group,
                OtherUser=c.Members.Where(m=>m.UserId!=myId).Select(m=>new{
                    m.User.Id,
                    m.User.Username,
                    m.User.ProfileImage,
                    m.User.LastSeen,
                    m.LastReadMessageId
                }).FirstOrDefault(),
                LastMessage=c.Messages.OrderByDescending(m=>m.Id).Select(m=>new{
                    m.Content,
                    m.CreatedAt,
                    m.SenderId
                }).FirstOrDefault(),
                UnreadCount=c.Messages.Count(msg=>
                    msg.SenderId!=myId 
                    && msg.DeletedAt==null 
                    && msg.Id>(c.Members
                        .Where(m=>m.UserId==myId)
                        .Select(m=>m.LastReadMessageId)
                        .FirstOrDefault() ?? 0))
                    
                
            })
            .ToListAsync();

        return Ok(conversations.OrderByDescending(c=>c.LastMessage?.CreatedAt ?? c.CreatedAt));
    }

    private Task<bool> IsMember(int conversationId, int userId)
    {
        return _db.ConversationMembers.AnyAsync(m=>m.ConversationId==conversationId && m.UserId==userId);
    }

    [HttpPost("{id}/messages")]
    public async Task<IActionResult> SendMessage(int id, SendMessageRequest request)
    {
        var myId=User.GetUserId();

        if(!await IsMember(id, myId))
            return Forbid();
        
        var message = new Message
        {
            ConversationId=id,
            SenderId=myId,
            Content=request.Content.Trim(),
            Type=MessageType.Text
        };

        _db.Messages.Add(message);
        await _db.SaveChangesAsync();

        var dto=new MessageDto
        {
            Id=message.Id,
            ConversationId=message.ConversationId,
            SenderId=message.SenderId,
            SenderUsername=User.Identity!.Name!,
            Content=message.Content,
            CreatedAt=message.CreatedAt
        };

        var memberIds=await _db.ConversationMembers
            .Where(m=>m.ConversationId==id) 
            .Select(m=>m.UserId.ToString())
            .ToListAsync();

        await _hub.Clients.Users(memberIds).SendAsync("ReceiveMessage", dto);

        return Ok(dto);
            
    }

    [HttpGet("{id}/messages")]
    public async Task<IActionResult> GetMessages(int id, [FromQuery] long? before, [FromQuery] int limit=30)
    {
        var myId=User.GetUserId();

        if(!await IsMember(id, myId))
            return Forbid();

        limit=Math.Clamp(limit, 1, 100);

        var query=_db.Messages.Where(m=>m.ConversationId==id);

        if(before != null)
            query=query.Where(m=>m.Id<before);

        var messages=await query
            .OrderByDescending(m=>m.Id)
            .Take(limit)
            .Select(m=>new MessageDto
            {
                Id=m.Id,
                ConversationId=m.ConversationId,
                SenderId=m.SenderId,
                SenderUsername=m.Sender.Username,
                Content=m.DeletedAt==null ? m.Content:null,
                CreatedAt=m.CreatedAt,
                EditedAt=m.EditedAt,
                IsDeleted=m.DeletedAt!=null
            })
            .ToListAsync();

            messages.Reverse();
            return Ok(messages);
    }

    [HttpPost("{id}/read")]
    public async Task<IActionResult> MarkRead(int id, MarkReadRequest request)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        // Mesaj gerçekten bu sohbete ait mi?
        var messageExists = await _db.Messages
            .AnyAsync(m => m.Id == request.MessageId && m.ConversationId == id);
        if (!messageExists)
            return BadRequest();

        // Sadece ileri doğru güncelle (eski bir id gelirse değiştirme)
        var updated = await _db.ConversationMembers
            .Where(m => m.ConversationId == id && m.UserId == myId
                && (m.LastReadMessageId == null || m.LastReadMessageId < request.MessageId))
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.LastReadMessageId, request.MessageId));

        if (updated > 0)
        {
            var memberIds = await _db.ConversationMembers
                .Where(m => m.ConversationId == id)
                .Select(m => m.UserId.ToString())
                .ToListAsync();

            await _hub.Clients.Users(memberIds).SendAsync("MessagesRead", new
            {
                conversationId = id,
                userId = myId,
                lastReadMessageId = request.MessageId
            });
        }

        return NoContent();
    }

    
    
}