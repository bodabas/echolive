export default function ConversationList({conversations, selectedId, onSelect, onlineUsers}){

    if(conversations.length===0){
        return <p style={{padding:12}}>Henüz sohbet yok.</p>;
    }

    return(
        <div>
            {conversations.map((c)=>(
                <div 
                    key={c.id} 
                    className={'conversation-item'+(c.id===selectedId ? ' selected':'')} 
                    onClick={()=>onSelect(c.id)}
                >
                    <strong>{c.isGroup ? c.name : c.otherUser?.username}{!c.isGroup && onlineUsers.has(c.otherUser?.id) && <span className="online-dot" />}</strong>
                    {c.unreadCount > 0 && c.id !== selectedId && (
                        <span className="unread-badge">{c.unreadCount}</span>
                    )}
                    <div className="conversation-preview">
                        {c.lastMessage?.isDeleted ? 'Bu mesaj silindi' : (c.lastMessage?.content ?? 'Henüz mesaj yok')}
                    </div>
                </div>
            ))}
        </div>
    );
}