import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import client from "../api/client";
import ConversationList from "../components/ConversationList";
import "./ChatPage.css";
import MessagePanel from "../components/MessagePanel";
import UserSearch from "../components/UserSearch";
import * as signalR from "@microsoft/signalr";
import CreateGroupForm from "../components/CreateGroupForm";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import useCall from "../hooks/useCall";
import CallWindow from "../components/CallWindow";

export default function ChatPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [connection, setConnection] = useState(null);
  const call = useCall(connection);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [showGroupForm, setShowGroupForm] = useState(false);

  function loadConversations() {
    client.get("/conversations").then((res) => setConversations(res.data));
  }

  function handleConversationStarted(id) {
    loadConversations();
    setSelectedId(id);
  }

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    const conn = new signalR.HubConnectionBuilder()
      .withUrl("/hubs/chat", {
        accessTokenFactory: () => localStorage.getItem("token"),
      })
      .withAutomaticReconnect()
      .build();

    conn.on("ReceiveMessage", () => loadConversations());
    conn.on("MessagesRead", () => loadConversations());
    conn.on("ConversationCreated", () => loadConversations());
    conn.on("MembersChanged", () => loadConversations());
    conn.on("MessageUpdated", () => loadConversations());
    conn.on("AccountDisabled", () => {
      alert("Hesabın yönetici tarafından devre dışı bırakıldı.");
      logout();
    });

    function refreshOnline() {
      conn
        .invoke("GetOnlineContacts")
        .then((ids) => setOnlineUsers(new Set(ids)));
    }

    conn.on("UserOnline", (userId) => {
      setOnlineUsers((prev) => new Set(prev).add(userId));
    });

    conn.on("UserOffline", ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      loadConversations();
    });

    conn.onreconnected(refreshOnline);

    conn
      .start()
      .then(() => {
        setConnection(conn);
        refreshOnline();
      })
      .catch((err) => console.error("SignalR bağlantı hatası:", err));

    return () => {
      conn.stop();
    };
  }, []);

  const selected = conversations.find((c) => c.id === selectedId);

  return (
    <div className="chat-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <Link to="/profile" className="me-link">
            <Avatar
              userId={user.id}
              username={user.username}
              profileImage={user.profileImage}
              size={32}
            />
            <strong>{user.username}</strong>
          </Link>
          <div>
            {user.role === "Admin" && (
              <button onClick={() => navigate("/admin")}>Yönetim</button>
            )}
            <button onClick={() => setShowGroupForm(true)}>Yeni grup</button>
            <button onClick={logout}>Çıkış</button>
          </div>
        </div>
        {showGroupForm ? (
          <CreateGroupForm
            onCreated={(id) => {
              setShowGroupForm(false);
              handleConversationStarted(id);
            }}
            onCancel={() => setShowGroupForm(false)}
          />
        ) : (
          <UserSearch onConversationStarted={handleConversationStarted} />
        )}
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onlineUsers={onlineUsers}
        />
      </aside>

      <main className="chat-main">
        {selected ? (
          <MessagePanel
            key={selected.id}
            conversationId={selected.id}
            connection={connection}
            title={
              selected.isGroup ? selected.name : selected.otherUser?.username
            }
            onMessageSent={loadConversations}
            otherUser={selected.isGroup ? null : selected.otherUser}
            isOnline={
              !selected.isGroup && onlineUsers.has(selected.otherUser?.id)
            }
            otherLastRead={
              selected.isGroup ? null : selected.otherUser?.lastReadMessageId
            }
            isGroup={selected.isGroup}
            memberCount={selected.memberCount}
            onCall={
              selected.isGroup
                ? null
                : (video) =>
                    call.startCall(
                      selected.id,
                      selected.otherUser?.username,
                      video,
                    )
            }
            callBusy={call.status !== "idle"}
          />
        ) : (
          <p style={{ padding: 12 }}>Bir sohbet seç</p>
        )}
      </main>
      <CallWindow call={call} />
    </div>
  );
}
