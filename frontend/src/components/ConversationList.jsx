export default function ConversationList({conversations, selectedId, onSelect}){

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
                    <strong>{c.isGroup ? c.name : c.otherUser?.username}</strong>
                    <div className="conversation-preview">
                        {c.lastMessage?.content ?? 'Henüz mesaj yok'}
                    </div>
                </div>
            ))}
        </div>
    );
}