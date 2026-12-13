import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import client from "../api/client";
import GroupMembers from './GroupMembers';
import MessageSearch from './MessageSearch';
import FileMessage from './FileMessage';

export default function MessagePanel({conversationId, title, onMessageSent, connection, otherUser, isOnline, otherLastRead, isGroup, memberCount}) {
    const {user}=useAuth();
    const [messages, setMessages]=useState([]);
    const [text, setText]=useState('');
    const bottomref=useRef(null);
    const fileInput = useRef(null);
    const [typingUsers, setTypingUsers] = useState({});
    const typingTimers = useRef({});
    const lastTypingSent = useRef(0);
    const [otherReadId, setOtherReadId] = useState(otherLastRead ?? 0);
    const lastMarked = useRef(0);
    const [showMembers, setShowMembers] = useState(false);
    const [showSearch, setShowSearch] = useState(false);
    const [editingId, setEditingId] = useState(null);
    

    useEffect(()=>{
        let ignore=false;

        client.get(`/conversations/${conversationId}/messages`).then((res)=>{
            if(!ignore) setMessages(res.data);
        });

        return ()=>{
            ignore=true;
        };
    }, [conversationId]);

    useEffect(()=>{
        bottomref.current?.scrollIntoView();
    }, [messages]);

    useEffect(() => {
        if (messages.length === 0) return;
        const lastId = messages[messages.length - 1].id;
        if (lastId <= lastMarked.current) return;

        lastMarked.current = lastId;
        client.post(`/conversations/${conversationId}/read`, { messageId: lastId })
            .catch(() => {});
    }, [messages, conversationId]);

    useEffect(() => {
        if (!connection) return;

        function clearTyping(userId) {
            clearTimeout(typingTimers.current[userId]);
            delete typingTimers.current[userId];
            setTypingUsers((prev) => {
                const next = { ...prev };
                delete next[userId];
                return next;
            });
        }

        function handleReceive(message) {
            if (message.conversationId !== conversationId) return;
            setMessages((prev) => prev.some((m) => m.id === message.id) ? prev : [...prev, message]);
            clearTyping(message.senderId);
        }

        function handleTyping({ conversationId: convId, userId, username }) {
            if (convId !== conversationId) return;
            setTypingUsers((prev) => ({ ...prev, [userId]: username }));
            clearTimeout(typingTimers.current[userId]);
            typingTimers.current[userId] = setTimeout(() => clearTyping(userId), 3000);
        }

        function handleRead({ conversationId: convId, userId, lastReadMessageId }) {
            if (convId !== conversationId || userId === user.id) return;
            setOtherReadId((prev) => Math.max(prev, lastReadMessageId));
        }

        function handleUpdated(message) {
            if (message.conversationId !== conversationId) return;
            setMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
        }

        connection.on('ReceiveMessage', handleReceive);
        connection.on('UserTyping', handleTyping);
        connection.on('MessagesRead', handleRead);
        connection.on('MessageUpdated', handleUpdated);

        const timers = typingTimers.current;
        return () => {
            connection.off('ReceiveMessage', handleReceive);
            connection.off('UserTyping', handleTyping);
            connection.off('MessagesRead', handleRead);
            connection.off('MessageUpdated', handleUpdated);
            Object.values(timers).forEach(clearTimeout);
        };
    }, [connection, conversationId, user.id]);

    function handleTextChange(e) {
        setText(e.target.value);

        const now = Date.now();
        if (connection && now - lastTypingSent.current > 2000) {
            lastTypingSent.current = now;
            connection.invoke('Typing', conversationId).catch(() => {});
        }
    }

    async function handleSend(e) {
        e.preventDefault();
        const content=text.trim();
        if(!content) return;

        if (editingId) {
            const res = await client.put(`/conversations/${conversationId}/messages/${editingId}`, { content });
            setMessages((prev) => prev.map((m) => (m.id === res.data.id ? res.data : m)));
            setEditingId(null);
            setText('');
            return;
        }

        const res=await client.post(`/conversations/${conversationId}/messages`,{content});

        setMessages((prev) => prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]);
        setText('');
        onMessageSent?.();
    }

    function startEdit(m) {
        setEditingId(m.id);
        setText(m.content);
    }

    function cancelEdit() {
        setEditingId(null);
        setText('');
    }

    async function handleDelete(m) {
        if (!window.confirm('Bu mesajı silmek istiyor musun?')) return;
        await client.delete(`/conversations/${conversationId}/messages/${m.id}`);
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, isDeleted: true, content: null } : x)));
    }

    async function handleFileChange(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
        alert('Dosya en fazla 10 MB olabilir.');
        return;
    }

    const form = new FormData();
    form.append('file', file);

    try {
        const res = await client.post(`/conversations/${conversationId}/files`, form);
        setMessages((prev) => prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]);
        onMessageSent?.();
    } catch (err) {
        alert(typeof err.response?.data === 'string' ? err.response.data : 'Dosya gönderilemedi.');
    }
}

    const typingNames = Object.values(typingUsers);
    const typingText = typingNames.length === 0
        ? ''
        : otherUser
            ? 'yazıyor…'
            : typingNames.join(', ') + ' yazıyor…';


    return(
        <>
            <div className="chat-header">
                <div className="chat-header-top">
                    <div>{title}</div>
                    <div className="header-buttons">
                        <button onClick={() => setShowSearch((s) => !s)}>
                            {showSearch ? 'Kapat' : 'Ara'}
                        </button>
                        {isGroup && (
                            <button onClick={() => setShowMembers((s) => !s)}>
                                {showMembers ? 'Kapat' : 'Üyeler'}
                            </button>
                        )}
                    </div>
                    
                </div>

                {typingText ? (
                    <div className="chat-status typing">{typingText}</div>
                ) : isGroup ? (
                    <div className="chat-status">{memberCount} üye</div>
                ) : otherUser && (
                    <div className="chat-status">
                        {isOnline
                            ? 'çevrimiçi'
                            : otherUser.lastSeen
                                ? 'son görülme ' + new Date(otherUser.lastSeen).toLocaleString('tr-TR', {
                                    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                                : ''}
                    </div>
                )}
            </div>

            {isGroup && showMembers && (
                <GroupMembers conversationId={conversationId} connection={connection} />
            )}

            {showSearch && <MessageSearch conversationId={conversationId} />}

            <div className="messages">
                {messages.map((m)=>(
                    <div
                        key={m.id}
                        className={'message'+(m.senderId===user.id ? ' mine' : '')}
                    >
                        {isGroup && m.senderId !== user.id && (
                            <div className="message-sender">{m.senderUsername}</div>
                        )}
                        {m.isDeleted
                            ? <div className="message-deleted">Bu mesaj silindi</div>
                            : m.type === 'Text'
                                ? <div>{m.content}</div>
                                : <FileMessage message={m} onLoad={() => bottomref.current?.scrollIntoView()} />
                        }
                        <div className="message-time">
                            {new Date(m.createdAt).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                            })}
                            {m.editedAt && !m.isDeleted && ' (düzenlendi)'}
                            {m.senderId === user.id && otherUser && (
                                <span className={'ticks' + (m.id <= otherReadId ? ' read' : '')}>
                                    {m.id <= otherReadId ? ' ✓✓' : ' ✓'}
                                </span>
                            )}
                        </div>
                        {m.senderId === user.id && !m.isDeleted && (
                            <div className="message-actions">
                                {m.type==='Text' && (<button type="button" onClick={() => startEdit(m)}>Düzenle</button>)}
                                <button type="button" onClick={() => handleDelete(m)}>Sil</button>
                            </div>
                        )}
                    </div>
                ))}
                <div ref={bottomref}/>
            </div>
            {editingId && (
                <div className="edit-bar">
                    Mesaj düzenleniyor
                    <button type="button" onClick={cancelEdit}>İptal</button>
                </div>
            )}    
            <form className="message-form" onSubmit={handleSend}>
                <input
                    type="file"
                    ref={fileInput}
                    onChange={handleFileChange}
                    hidden
                    accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.docx,.xlsx,.pptx,.zip"
                />
                <button
                    type="button"
                    className="attach-button"
                    onClick={() => fileInput.current.click()}
                    disabled={!!editingId}
                >
                    📎
                </button>
                <input 
                    type="text" 
                    placeholder="Mesaj yaz..."
                    value={text}
                    onChange={handleTextChange}
                />
                <button type="submit">{editingId ? 'Kaydet' : 'Gönder'}</button>
            </form>
        </>
    );
}