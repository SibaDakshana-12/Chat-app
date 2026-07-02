import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function initials(name) {
  return name.trim().slice(0, 2).toUpperCase();
}

export default function Chat({ username, serverUrl, onLogout }) {
  const [online, setOnline] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [conversations, setConversations] = useState({});
  const [unread, setUnread] = useState({}); 
  const [draft, setDraft] = useState("");
  const [systemMsg, setSystemMsg] = useState("");
  const [typingFrom, setTypingFrom] = useState("");

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const activeUserRef = useRef(null); 
  
  useEffect(() => {
    activeUserRef.current = activeUser;
  }, [activeUser]);

  useEffect(() => {
    const socket = io(serverUrl);
    socketRef.current = socket;

    socket.emit("join", username);
    socket.on("presence", (users) => {
      setOnline(users.filter((u) => u.toLowerCase() !== username.toLowerCase()));
    });

    socket.on("history", ({ with: withUser, messages }) => {
      setConversations((prev) => ({ ...prev, [withUser]: messages }));
    });

    socket.on("private_message", (msg) => {
      const other = msg.from === username ? msg.to : msg.from;
      setConversations((prev) => ({
        ...prev,
        [other]: [...(prev[other] || []), msg],
      }));

      if (msg.from !== username && activeUserRef.current !== other) {
        setUnread((prev) => ({ ...prev, [other]: (prev[other] || 0) + 1 }));
      }
    });

    socket.on("system", (text) => {
      setSystemMsg(text);
      setTimeout(() => setSystemMsg(""), 3000);
    });

    socket.on("typing", ({ from, isTyping }) => {
      if (activeUserRef.current === from) {
        setTypingFrom(isTyping ? from : "");
      }
    });

    return () => socket.disconnect();
  }, [serverUrl, username]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversations, activeUser]);

  const openConversation = (otherUser) => {
    setActiveUser(otherUser);
    setUnread((prev) => ({ ...prev, [otherUser]: 0 }));
    if (!conversations[otherUser]) {
      socketRef.current.emit("get_history", otherUser);
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!draft.trim() || !activeUser) return;
    socketRef.current.emit("private_message", { to: activeUser, text: draft });
    setDraft("");
    socketRef.current.emit("typing", { to: activeUser, isTyping: false });
  };

  const handleTyping = (e) => {
    setDraft(e.target.value);
    if (!activeUser) return;
    socketRef.current.emit("typing", { to: activeUser, isTyping: true });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current.emit("typing", { to: activeUser, isTyping: false });
    }, 1200);
  };

  const activeMessages = activeUser ? conversations[activeUser] || [] : [];

  return (
    <div className="chat-screen">
      <aside className="contacts-pane">
        <div className="contacts-header">
          <span className="me-badge">{initials(username)}</span>
          <div>
            <div className="me-name">{username}</div>
            <button className="logout-link" onClick={onLogout}>
              Log out
            </button>
          </div>
        </div>

        <div className="contacts-list">
          {online.length === 0 && (
            <p className="empty-hint">No one else is online yet.</p>
          )}
          {online.map((user) => (
            <button
              key={user}
              className={`contact-row ${activeUser === user ? "active" : ""}`}
              onClick={() => openConversation(user)}
            >
              <span className="contact-avatar">{initials(user)}</span>
              <span className="contact-name">{user}</span>
              {unread[user] > 0 && (
                <span className="unread-badge">{unread[user]}</span>
              )}
            </button>
          ))}
        </div>
      </aside>

      <section className="conversation-pane">
        {!activeUser ? (
          <div className="no-chat-selected">
            <p>Select someone from the list to start chatting</p>
          </div>
        ) : (
          <>
            <header className="chat-header">
              <div>
                <h2>{activeUser}</h2>
                <span className="online-count">
                  {online.includes(activeUser) ? "Online" : "Offline"}
                </span>
              </div>
            </header>

            <div className="messages-pane">
              {activeMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`message-bubble ${
                    msg.from === username ? "own" : "other"
                  }`}
                >
                  <div className="message-meta">
                    <span className="message-time">{formatTime(msg.timestamp)}</span>
                  </div>
                  <div className="message-text">{msg.text}</div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            <div className="status-line">
              {systemMsg ||
                (typingFrom === activeUser ? `${activeUser} is typing...` : "\u00A0")}
            </div>

            <form className="composer" onSubmit={sendMessage}>
              <input
                type="text"
                placeholder={`Message ${activeUser}`}
                value={draft}
                onChange={handleTyping}
              />
              <button type="submit">Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}