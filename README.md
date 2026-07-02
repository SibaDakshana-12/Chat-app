# Chat App

A basic real-time chat application built for the Vedaz Software Development internship assignment.

## Stack

- **Frontend:** React (Vite) + `socket.io-client`
- **Backend:** Node.js + Express + `Socket.io`

React was used instead of React Native so the app can be run and demoed instantly in a browser without native tooling. The UI shows a WhatsApp/Slack-style two-pane layout: a contacts sidebar on the left and the open conversation on the right.

## Features

- Real-time private (1-to-1) messaging over WebSockets (Socket.io) — no polling
- Contacts sidebar listing everyone currently online; click any person to open a private conversation with them
- Separate message thread per contact, so conversations with different people don't mix
- Unread-message badges on contacts you haven't opened yet
- Dummy login: enter any username to join (no password, as allowed by the brief)
- Message timestamps
- "User is typing…" indicator (per conversation)
- Join/leave system messages
- Per-conversation chat history kept on the server and sent when you open that contact

## Project structure

```
chat-app/
├── server/           # Node.js + Socket.io backend
│   ├── index.js
│   └── package.json
└── client/           # React (Vite) frontend
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   │   ├── Login.jsx
    │   │   └── Chat.jsx
    │   └── App.css
    └── package.json
```

## Running locally

### 1. Backend

```bash
cd server
npm install
npm start
```

Server runs on `http://localhost:4000`.

### 2. Frontend

In a new terminal:

```bash
cd client
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

By default the client points at `http://localhost:4000`. To change this (e.g. after deploying the server), copy `client/.env.example` to `client/.env` and set `VITE_SERVER_URL`.

### 3. Try it out

Open `http://localhost:5173` in three or four different browser windows/tabs (or a mix of normal + incognito), log in with a different username in each. Every window's sidebar will list the others as online contacts — click on any name to open a private 1-to-1 thread with just that person, and switch between conversations freely.

## How it works

- On login, the client calls `POST /api/login` with a username (dummy — any non-empty value is accepted) and stores it in local React state.
- The client then opens a Socket.io connection and emits a `join` event with the username. The server maps `username -> socket.id` so it can route messages directly to the right person.
- The server broadcasts a `presence` event (list of online usernames) to everyone whenever someone joins or leaves, which populates each client's contacts sidebar.
- Clicking a contact emits `get_history` for that specific pair of users; the server looks up (or creates) an in-memory conversation keyed by the two usernames and returns it via a `history` event.
- Sending a message emits `private_message` with `{ to, text }`. The server timestamps and stores it in that pair's conversation, then delivers it only to the sender and the specific recipient's socket (not broadcast to everyone) — this is what keeps conversations private and separate per contact.
- `typing` events are similarly routed to just the other person in the active conversation.

## Notes

- Chat history is kept in memory on the server, per conversation pair (last 200 messages each) — it resets on server restart. Swapping in a database (MongoDB/Postgres) would be the next step for persistence.
- No real authentication/password is implemented, per the assignment's "can be dummy for now" note.
- Only online users appear in the sidebar; there's no persisted contact/friends list, since the brief calls for a basic chat app rather than a full social app.