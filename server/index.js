const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 4000;
const MESSAGE_HISTORY_LIMIT_PER_CONVO = 200;
const conversations = new Map(); 
const onlineUsers = new Map(); 
const socketsByUsername = new Map(); 

function conversationKey(userA, userB) {
  return [userA, userB].sort((a, b) => a.localeCompare(b)).join("::");
}

function getConversation(userA, userB) {
  const key = conversationKey(userA, userB);
  if (!conversations.has(key)) conversations.set(key, []);
  return conversations.get(key);
}

app.post("/api/login", (req, res) => {
  const { username } = req.body;
  if (!username || !username.trim()) {
    return res.status(400).json({ error: "Username is required" });
  }
  return res.json({ username: username.trim() });
});

app.get("/", (req, res) => {
  res.send("Chat server is running");
});

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on("join", (username) => {
    const clean = (username || "").trim();
    if (!clean) return;

    socket.data.username = clean;
    onlineUsers.set(socket.id, clean);
    socketsByUsername.set(clean.toLowerCase(), socket.id);

    io.emit("presence", Array.from(new Set(onlineUsers.values())));
    socket.broadcast.emit("system", `${clean} joined the chat`);
  });

  socket.on("get_history", (withUsername) => {
    const me = socket.data.username;
    if (!me || !withUsername) return;
    const history = getConversation(me, withUsername);
    socket.emit("history", { with: withUsername, messages: history });
  });

  socket.on("private_message", ({ to, text }) => {
    const from = socket.data.username;
    if (!from || !to || !text || !text.trim()) return;

    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      from,
      to,
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };

    const convo = getConversation(from, to);
    convo.push(message);
    if (convo.length > MESSAGE_HISTORY_LIMIT_PER_CONVO) {
      convo.splice(0, convo.length - MESSAGE_HISTORY_LIMIT_PER_CONVO);
    }

    socket.emit("private_message", message);
    const recipientSocketId = socketsByUsername.get(to.toLowerCase());
    if (recipientSocketId && recipientSocketId !== socket.id) {
      io.to(recipientSocketId).emit("private_message", message);
    }
  });

  socket.on("typing", ({ to, isTyping }) => {
    const from = socket.data.username;
    if (!from || !to) return;
    const recipientSocketId = socketsByUsername.get(to.toLowerCase());
    if (recipientSocketId) {
      io.to(recipientSocketId).emit("typing", { from, isTyping });
    }
  });

  socket.on("disconnect", () => {
    const username = onlineUsers.get(socket.id);
    onlineUsers.delete(socket.id);
    if (username && socketsByUsername.get(username.toLowerCase()) === socket.id) {
      socketsByUsername.delete(username.toLowerCase());
    }
    if (username) {
      io.emit("presence", Array.from(new Set(onlineUsers.values())));
      socket.broadcast.emit("system", `${username} left the chat`);
    }
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

server.listen(PORT, () => {
  console.log(`Chat server listening on http://localhost:${PORT}`);
});