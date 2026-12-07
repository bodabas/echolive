import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import client from "../api/client";

export default function MessagePanel({conversationId, title, onMessageSent, connection, otherUser, isOnline}) {
    const {user}=useAuth();
    const [messages, setMessages]=useState([]);
    const [text, setText]=useState('');
    const bottomref=useRef(null);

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

    useEffect(()=>{
        if(!connection) return;

        function handleReceive(message){
            if(message.conversationId!==conversationId){
                return;
            }
            setMessages((prev)=>prev.some((m)=>m.id===message.id) ?
    prev : [...prev, message]);
        }

        connection.on('ReceiveMessage', handleReceive);
        return ()=>connection.off('ReceiveMessage', handleReceive);
    }, [connection,conversationId]);

    async function handleSend(e) {
        e.preventDefault();
        const content=text.trim();
        if(!content) return;

        const res=await client.post(`/conversations/${conversationId}/messages`,{content});

        setMessages((prev) => prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]);
        setText('');
        onMessageSent?.();
    }


    return(
        <>
            <div className="chat-header">
                {title}
                {otherUser && (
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

            <div className="messages">
                {messages.map((m)=>(
                    <div
                        key={m.id}
                        className={'message'+(m.senderId===user.id ? ' mine' : '')}
                    >
                        <div>{m.content}</div>
                        <div className="message-time">
                            {new Date(m.createdAt).toLocaleTimeString('tr-TR', {
                                hour:'2-digit',
                                minute:'2-digit',
                            })}
                        </div>
                    </div>
                ))}
                <div ref={bottomref}/>
            </div>

            <form className="message-form" onSubmit={handleSend}>
                <input 
                    type="text" 
                    placeholder="Mesaj yaz..."
                    value={text}
                    onChange={(e)=>setText(e.target.value)}
                />
                <button type="submit">Gönder</button>
            </form>
        </>
    );
}