import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
import ConversationList from '../components/ConversationList';
import './ChatPage.css';
import MessagePanel from '../components/MessagePanel';
import UserSearch from '../components/UserSearch';
import * as signalR from '@microsoft/signalr';


export default function ChatPage(){
    const {user, logout}=useAuth();
    const [conversations, setConversations]=useState([]);
    const [selectedId, setSelectedId]=useState(null);
    const [connection, setConnection] = useState(null);

    function loadConversations(){
        client.get('/conversations').then((res)=>setConversations(res.data));
    }

    function handleConversationStarted(id){
        loadConversations();
        setSelectedId(id);
    }

    useEffect(()=>{
        loadConversations();
    }, []);

    useEffect(()=>{
        const conn = new signalR.HubConnectionBuilder()
            .withUrl('/hubs/chat', {accessTokenFactory:()=>
    localStorage.getItem('token')})
            .withAutomaticReconnect()
            .build();

        conn.on('ReceviveMessage',()=>loadConversations());

        conn.start()
            .then(()=>setConnection(conn))
            .catch((err)=>console.error('SignalR baplantı hatası:',
    err));

        return()=>{conn.stop();};
    },[]);

    const selected=conversations.find((c)=>c.id===selectedId);

    return(
        <div className="chat-layout">
            <aside className="sidebar">
                <div className="sidebar-header">
                    <strong>{user.username}</strong>
                    <button onClick={logout}>Çıkış</button>
                </div>
                <UserSearch onConversationStarted={handleConversationStarted}/>
                <ConversationList
                    conversations={conversations}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                />
            </aside>

            <main className="chat-main">
                {selected ? (
                    <MessagePanel
                        key={selected.id}
                        conversationId={selected.id}
                        connection={connection}
                        title={selected.isGroup ? selected.name : selected.otherUser?.username}
                        onMessageSent={loadConversations}
                    />
                ):(
                    <p style={{padding:12}}>Bir sohbet seç</p>
                )}
            </main>
        </div>
    );
}