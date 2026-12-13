import Avatar from "./Avatar";

function preview(last) {
  if (!last) return "Henüz mesaj yok";
  if (last.isDeleted) return "Bu mesaj silindi";
  if (last.type === "Image") return "📷 Fotoğraf";
  if (last.type === "File") return "📎 " + last.fileName;
  return last.content;
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
  onlineUsers,
}) {
  if (conversations.length === 0) {
    return <p style={{ padding: 12 }}>Henüz sohbet yok.</p>;
  }

  return (
    <div>
      {conversations.map((c) => (
        <div
          key={c.id}
          className={
            "conversation-item" + (c.id === selectedId ? " selected" : "")
          }
          onClick={() => onSelect(c.id)}
        >
          <Avatar
            userId={c.otherUser?.id}
            username={c.isGroup ? c.name : c.otherUser?.username}
            profileImage={c.isGroup ? null : c.otherUser?.profileImage}
          />
          <div className="conversation-body">
            <strong>
              {c.isGroup ? c.name : c.otherUser?.username}
              {!c.isGroup && onlineUsers.has(c.otherUser?.id) && (
                <span className="online-dot" />
              )}
            </strong>
            <div className="conversation-preview">{preview(c.lastMessage)}</div>
          </div>
          {c.unreadCount > 0 && c.id !== selectedId && (
            <span className="unread-badge">{c.unreadCount}</span>
          )}
        </div>
      ))}
    </div>
  );
}
