using Microsoft.AspNetCore.StaticFiles;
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
    private readonly IWebHostEnvironment _env;
    private const long MaxFileSize = 10 * 1024 * 1024;

    private static readonly Dictionary<string, MessageType> AllowedExtensions = new()
    {
        [".jpg"] = MessageType.Image,
        [".jpeg"] = MessageType.Image,
        [".png"] = MessageType.Image,
        [".gif"] = MessageType.Image,
        [".webp"] = MessageType.Image,
        [".pdf"] = MessageType.File,
        [".txt"] = MessageType.File,
        [".docx"] = MessageType.File,
        [".xlsx"] = MessageType.File,
        [".pptx"] = MessageType.File,
        [".zip"] = MessageType.File
    };

    public ConversationsController(AppDbContext db, IHubContext<ChatHub> hub, IWebHostEnvironment env)
    {
        _db = db;
        _hub = hub;
        _env = env;
    }

    [HttpPost("private")]
    public async Task<IActionResult> StartPrivate(StartPrivateConversationRequest request)
    {
        var myId = User.GetUserId();

        if (myId == request.UserId)
        {
            return BadRequest("Kendinle sohbet başlatamazsın.");
        }

        var otherExists = await _db.Users.AnyAsync(u => u.Id == request.UserId && u.IsActive);

        if (!otherExists)
        {
            return NotFound();
        }

        var existing = await _db.Conversations
            .Where(c => c.Type == ConversationType.Private
            && c.Members.Any(m => m.UserId == myId)
            && c.Members.Any(m => m.UserId == request.UserId))
            .FirstOrDefaultAsync();

        if (existing != null)
        {
            return Ok(new { existing.Id });
        }

        var conversation = new Conversation
        {
            Type = ConversationType.Private,
            CreatedById = myId
        };
        conversation.Members.Add(new ConversationMember { UserId = myId });
        conversation.Members.Add(new ConversationMember { UserId = request.UserId });

        _db.Conversations.Add(conversation);
        await _db.SaveChangesAsync();

        return Ok(new { conversation.Id });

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

        var conversations = await _db.Conversations
            .Where(c => c.Members.Any(m => m.UserId == myId))
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.CreatedAt,
                IsGroup = c.Type == ConversationType.Group,
                MemberCount = c.Members.Count(),
                OtherUser = c.Members.Where(m => m.UserId != myId).Select(m => new
                {
                    m.User.Id,
                    m.User.Username,
                    m.User.ProfileImage,
                    m.User.LastSeen,
                    m.LastReadMessageId
                }).FirstOrDefault(),
                LastMessage = c.Messages.OrderByDescending(m => m.Id).Select(m => new
                {
                    Content = m.DeletedAt == null ? m.Content : null,
                    m.CreatedAt,
                    m.SenderId,
                    IsDeleted = m.DeletedAt != null,
                    m.Type,
                    m.FileName,
                }).FirstOrDefault(),
                UnreadCount = c.Messages.Count(msg =>
                    msg.SenderId != myId
                    && msg.DeletedAt == null
                    && msg.Id > (c.Members
                        .Where(m => m.UserId == myId)
                        .Select(m => m.LastReadMessageId)
                        .FirstOrDefault() ?? 0))


            })
            .ToListAsync();

        return Ok(conversations.OrderByDescending(c => c.LastMessage?.CreatedAt ?? c.CreatedAt));
    }

    private Task<bool> IsMember(int conversationId, int userId)
    {
        return _db.ConversationMembers.AnyAsync(m => m.ConversationId == conversationId && m.UserId == userId);
    }

    private Task<ConversationMember?> GetMyMembership(int conversationId, int userId)
    {
        return _db.ConversationMembers
            .Include(m => m.Conversation)
            .FirstOrDefaultAsync(m => m.ConversationId == conversationId && m.UserId == userId);
    }

    // Gruptaki herkese (ve gerekirse çıkarılan kişiye) "üyeler değişti" bilgisi
    private async Task NotifyMembersChanged(int conversationId, params int[] extraUserIds)
    {
        var ids = await _db.ConversationMembers
            .Where(m => m.ConversationId == conversationId)
            .Select(m => m.UserId)
            .ToListAsync();

        ids.AddRange(extraUserIds);

        await _hub.Clients.Users(ids.Distinct().Select(i => i.ToString()))
            .SendAsync("MembersChanged", conversationId);
    }

    private Task<List<string>> GetMemberIdStrings(int conversationId)
    {
        return _db.ConversationMembers
            .Where(m => m.ConversationId == conversationId)
            .Select(m => m.UserId.ToString())
            .ToListAsync();
    }

    private static MessageDto ToDto(Message m)
    {
        return new MessageDto
        {
            Id = m.Id,
            ConversationId = m.ConversationId,
            SenderId = m.SenderId,
            SenderUsername = m.Sender.Username,
            Content = m.DeletedAt == null ? m.Content : null,
            CreatedAt = m.CreatedAt,
            EditedAt = m.EditedAt,
            IsDeleted = m.DeletedAt != null,
            Type = m.Type,
            FileName = m.FileName,
            FileSize = m.FileSize
        };
    }

    private Task<Message?> FindMessage(int conversationId, long messageId)
    {
        return _db.Messages
            .Include(m => m.Sender)
            .FirstOrDefaultAsync(m => m.Id == messageId && m.ConversationId == conversationId);
    }

    [HttpPost("{id}/messages")]
    public async Task<IActionResult> SendMessage(int id, SendMessageRequest request)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        var message = new Message
        {
            ConversationId = id,
            SenderId = myId,
            Content = request.Content.Trim(),
            Type = MessageType.Text
        };

        _db.Messages.Add(message);
        await _db.SaveChangesAsync();

        var dto = new MessageDto
        {
            Id = message.Id,
            ConversationId = message.ConversationId,
            SenderId = message.SenderId,
            SenderUsername = User.Identity!.Name!,
            Content = message.Content,
            CreatedAt = message.CreatedAt
        };

        var memberIds = await _db.ConversationMembers
            .Where(m => m.ConversationId == id)
            .Select(m => m.UserId.ToString())
            .ToListAsync();

        await _hub.Clients.Users(memberIds).SendAsync("ReceiveMessage", dto);

        return Ok(dto);

    }

    [HttpPost("{id}/files")]
    [RequestSizeLimit(MaxFileSize + 1024 * 1024)]
    public async Task<IActionResult> UploadFile(int id, IFormFile file)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        if (file == null || file.Length == 0)
            return BadRequest("Dosya seçilmedi.");
        if (file.Length > MaxFileSize)
            return BadRequest("Dosya en fazla 10 MB olabilir.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.TryGetValue(extension, out var type))
            return BadRequest("Bu dosya türüne izin verilmiyor.");

        var storedName = Guid.NewGuid().ToString("N") + extension;
        var folder = Path.Combine(_env.ContentRootPath, "uploads");
        Directory.CreateDirectory(folder);

        await using (var stream = System.IO.File.Create(Path.Combine(folder, storedName)))
        {
            await file.CopyToAsync(stream);
        }

        var message = new Message
        {
            ConversationId = id,
            SenderId = myId,
            Type = type,
            FileName = Path.GetFileName(file.FileName),
            StoredFileName = storedName,
            FileSize = file.Length
        };

        _db.Messages.Add(message);
        await _db.SaveChangesAsync();
        await _db.Entry(message).Reference(m => m.Sender).LoadAsync();

        var dto = ToDto(message);
        await _hub.Clients.Users(await GetMemberIdStrings(id)).SendAsync("ReceiveMessage", dto);
        return Ok(dto);
    }

    [HttpGet("{id}/messages/{messageId}/file")]
    public async Task<IActionResult> GetFile(int id, long messageId)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        var message = await _db.Messages
            .FirstOrDefaultAsync(m => m.Id == messageId && m.ConversationId == id);
        if (message == null || message.StoredFileName == null || message.DeletedAt != null)
            return NotFound();

        var path = Path.Combine(_env.ContentRootPath, "uploads", message.StoredFileName);
        if (!System.IO.File.Exists(path))
            return NotFound();

        new FileExtensionContentTypeProvider().TryGetContentType(path, out var contentType);
        return PhysicalFile(path, contentType ?? "application/octet-stream", message.FileName);
    }

    [HttpGet("{id}/messages")]
    public async Task<IActionResult> GetMessages(int id, [FromQuery] long? before, [FromQuery] int limit = 30)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        limit = Math.Clamp(limit, 1, 100);

        var query = _db.Messages.Where(m => m.ConversationId == id);

        if (before != null)
            query = query.Where(m => m.Id < before);

        var messages = await query
            .OrderByDescending(m => m.Id)
            .Take(limit)
            .Select(m => new MessageDto
            {
                Id = m.Id,
                ConversationId = m.ConversationId,
                SenderId = m.SenderId,
                SenderUsername = m.Sender.Username,
                Content = m.DeletedAt == null ? m.Content : null,
                CreatedAt = m.CreatedAt,
                EditedAt = m.EditedAt,
                IsDeleted = m.DeletedAt != null,
                Type = m.Type,
                FileName = m.FileName,
                FileSize = m.FileSize
            })
            .ToListAsync();

        messages.Reverse();
        return Ok(messages);
    }

    [HttpGet("{id}/messages/search")]
    public async Task<IActionResult> SearchMessages(int id, [FromQuery] string? q)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        var term = (q ?? "").Trim();
        if (term.Length < 2)
            return BadRequest("En az 2 karakter girin.");

        var escaped = term.EscapeLike();

        var messages = await _db.Messages
            .Include(m => m.Sender)
            .Where(m => m.ConversationId == id
                && m.DeletedAt == null
                && EF.Functions.ILike(m.Content!, $"%{escaped}%", "\\"))
            .OrderByDescending(m => m.Id)
            .Take(50)
            .ToListAsync();

        return Ok(messages.Select(ToDto));
    }

    [HttpPut("{id}/messages/{messageId}")]
    public async Task<IActionResult> EditMessage(int id, long messageId, SendMessageRequest request)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        var message = await FindMessage(id, messageId);
        if (message == null)
            return NotFound();
        if (message.SenderId != myId)
            return Forbid();
        if (message.DeletedAt != null)
            return BadRequest("Silinmiş mesaj düzenlenemez.");
        if (message.Type != MessageType.Text)
            return BadRequest("Dosya mesajı düzenlenemez.");

        message.Content = request.Content.Trim();
        message.EditedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var dto = ToDto(message);
        await _hub.Clients.Users(await GetMemberIdStrings(id)).SendAsync("MessageUpdated", dto);
        return Ok(dto);
    }

    [HttpDelete("{id}/messages/{messageId}")]
    public async Task<IActionResult> DeleteMessage(int id, long messageId)
    {
        var myId = User.GetUserId();

        if (!await IsMember(id, myId))
            return Forbid();

        var message = await FindMessage(id, messageId);
        if (message == null)
            return NotFound();
        if (message.SenderId != myId)
            return Forbid();
        if (message.DeletedAt != null)
            return NoContent();

        message.DeletedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _hub.Clients.Users(await GetMemberIdStrings(id)).SendAsync("MessageUpdated", ToDto(message));
        return NoContent();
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

    [HttpGet("{id}/members")]
    public async Task<IActionResult> GetMembers(int id)
    {
        var myId = User.GetUserId();
        if (!await IsMember(id, myId))
            return Forbid();

        var members = await _db.ConversationMembers
            .Where(m => m.ConversationId == id)
            .OrderBy(m => m.JoinedAt)
            .Select(m => new
            {
                m.User.Id,
                m.User.Username,
                IsAdmin = m.Role == MemberRole.Admin
            })
            .ToListAsync();

        return Ok(members);
    }

    [HttpPost("{id}/members")]
    public async Task<IActionResult> AddMember(int id, AddMemberRequest request)
    {
        var myId = User.GetUserId();
        var me = await GetMyMembership(id, myId);

        if (me == null)
            return Forbid();
        if (me.Conversation.Type != ConversationType.Group)
            return BadRequest("Birebir sohbete üye eklenemez.");
        if (me.Role != MemberRole.Admin)
            return Forbid();

        if (!await _db.Users.AnyAsync(u => u.Id == request.UserId && u.IsActive))
            return NotFound();
        if (await IsMember(id, request.UserId))
            return BadRequest("Bu kişi zaten grupta.");

        var count = await _db.ConversationMembers.CountAsync(m => m.ConversationId == id);
        if (count >= 50)
            return BadRequest("Grup dolu.");

        // Eski mesajlar yeni üyeye okunmamış görünmesin
        var lastMessageId = await _db.Messages
            .Where(m => m.ConversationId == id)
            .MaxAsync(m => (long?)m.Id);

        _db.ConversationMembers.Add(new ConversationMember
        {
            ConversationId = id,
            UserId = request.UserId,
            Role = MemberRole.Member,
            LastReadMessageId = lastMessageId
        });
        await _db.SaveChangesAsync();

        await NotifyMembersChanged(id);
        return NoContent();
    }

    [HttpDelete("{id}/members/{userId}")]
    public async Task<IActionResult> RemoveMember(int id, int userId)
    {
        var myId = User.GetUserId();
        var me = await GetMyMembership(id, myId);

        if (me == null)
            return Forbid();
        if (me.Conversation.Type != ConversationType.Group)
            return BadRequest("Birebir sohbetten çıkılamaz.");

        var leaving = userId == myId;
        if (!leaving && me.Role != MemberRole.Admin)
            return Forbid();

        var target = leaving
            ? me
            : await _db.ConversationMembers
                .FirstOrDefaultAsync(m => m.ConversationId == id && m.UserId == userId);
        if (target == null)
            return NotFound();

        _db.ConversationMembers.Remove(target);

        // Giden son yöneticiyse en eski üyeyi yönetici yap
        if (target.Role == MemberRole.Admin)
        {
            var hasOtherAdmin = await _db.ConversationMembers.AnyAsync(m =>
                m.ConversationId == id && m.UserId != target.UserId && m.Role == MemberRole.Admin);

            if (!hasOtherAdmin)
            {
                var next = await _db.ConversationMembers
                    .Where(m => m.ConversationId == id && m.UserId != target.UserId)
                    .OrderBy(m => m.JoinedAt)
                    .FirstOrDefaultAsync();

                if (next != null)
                    next.Role = MemberRole.Admin;
            }
        }

        await _db.SaveChangesAsync();

        await NotifyMembersChanged(id, userId); // çıkarılan kişi de haberdar olsun
        return NoContent();
    }



}