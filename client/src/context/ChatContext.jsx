import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { io } from "socket.io-client";

import {
  getAuthToken,
  MESSAGE_SERVER_URL,
} from "../api/messageApi";

import ChatWindow from "../components/messaging/ChatWindow";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [activeUser, setActiveUser] = useState(null);

  const [socket, setSocket] = useState(null);

  const [connected, setConnected] = useState(false);

  const [minimized, setMinimized] = useState(false);

  const [token, setToken] = useState(getAuthToken);

  useEffect(() => {
    const syncAuth = () => {
      setToken(getAuthToken());
    };

    window.addEventListener("storage", syncAuth);

    window.addEventListener(
      "careersync:auth-change",
      syncAuth
    );

    return () => {
      window.removeEventListener(
        "storage",
        syncAuth
      );

      window.removeEventListener(
        "careersync:auth-change",
        syncAuth
      );
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setActiveUser(null);
      setSocket(null);
      setConnected(false);
      return;
    }

    const newSocket = io(MESSAGE_SERVER_URL, {
      auth: {
        token,
      },

      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    const handleConnect = () => {
      setConnected(true);
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    newSocket.on("connect", handleConnect);

    newSocket.on(
      "disconnect",
      handleDisconnect
    );

    newSocket.on(
      "connect_error",
      handleDisconnect
    );

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [token]);

  function openChat(user) {
    const id = user?._id || user?.id;

    if (!id) {
      console.error("Connected user ID is missing");
      return;
    }

    const currentToken = getAuthToken();

    if (!currentToken) {
      return;
    }

    setToken(currentToken);

    setActiveUser({
      id: String(id),

      name:
        user.name ||
        user.fullName ||
        user.username ||
        "Connected User",

      avatar:
        user.profilePicture ||
        user.profileImage ||
        user.avatar ||
        "",
    });

    setMinimized(false);
  }

  function closeChat() {
    setActiveUser(null);
    setMinimized(false);
  }

  return (
    <ChatContext.Provider
      value={{
        activeUser,
        socket,
        connected,
        minimized,
        openChat,
        closeChat,
        setMinimized,
      }}
    >
      {children}

      {activeUser && token && (
        <ChatWindow key={activeUser.id} />
      )}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);

  if (!context) {
    throw new Error(
      "useChat must be used inside ChatProvider"
    );
  }

  return context;
}