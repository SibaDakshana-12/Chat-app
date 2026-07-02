import { useState } from "react";
import Login from "./components/Login.jsx";
import Chat from "./components/Chat.jsx";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:4000";

export default function App() {
  const [username, setUsername] = useState(null);

  return (
    <div className="app-shell">
      {username ? (
        <Chat
          username={username}
          serverUrl={SERVER_URL}
          onLogout={() => setUsername(null)}
        />
      ) : (
        <Login serverUrl={SERVER_URL} onLogin={setUsername} />
      )}
    </div>
  );
}
