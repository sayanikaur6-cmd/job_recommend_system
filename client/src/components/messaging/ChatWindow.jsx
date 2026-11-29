import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  X,
  Minus,
  Maximize2,
  Send,
  Check,
  CheckCheck,
  MessageCircle,
} from "lucide-react";

import { useChat } from "../../context/ChatContext";

import {
  getMessages,
  sendMessage,
  markAsRead,
} from "../../api/messageApi";

import "./messaging.css";

function mergeMessages(previous, incoming) {
  const map = new Map();

  [...previous, ...incoming].forEach((message) => {
    const id = String(message._id);

    const existing = map.get(id);

    map.set(id, {
      ...existing,
      ...message,

      isRead: Boolean(
        existing?.isRead || message.isRead
      ),

      readAt:
        message.readAt ||
        existing?.readAt ||
        null,
    });
  });

  return Array.from(map.values()).sort(
    (a, b) =>
      new Date(a.createdAt) -
      new Date(b.createdAt)
  );
}

export default function ChatWindow() {
  const {
    activeUser,
    socket,
    connected,
    minimized,
    setMinimized,
    closeChat,
  } = useChat();

  const [messages, setMessages] = useState([]);

  const [input, setInput] = useState("");

  const [loading, setLoading] = useState(true);

  const [sending, setSending] = useState(false);

  const [typing, setTyping] = useState(false);

  const [error, setError] = useState("");

  const [hasMore, setHasMore] = useState(false);

  const [loadingOlder, setLoadingOlder] =
    useState(false);

  const bottomRef = useRef(null);

  const scrollRef = useRef(null);

  const typingTimer = useRef(null);

  const remoteTypingTimer = useRef(null);

  const skipScroll = useRef(false);

  const active = useRef(true);

  const userId = activeUser.id;

  // Load previous messages

  useEffect(() => {
    active.current = true;

    let cancelled = false;

    async function loadConversation() {
      try {
        setLoading(true);
        setError("");

        const data = await getMessages(userId);

        if (cancelled) return;

        setMessages((previous) =>
          mergeMessages(previous, data.messages)
        );

        setHasMore(data.hasMore);
      } catch (error) {
        if (!cancelled) {
          setError(
            error.response?.data?.message ||
            "Unable to load messages"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadConversation();

    return () => {
      cancelled = true;
      active.current = false;
    };
  }, [userId, connected]);

  // Real-time message listeners

  useEffect(() => {
    if (!socket) return;

    function handleNewMessage(message) {
      const belongsToConversation =
        String(message.sender) === userId ||
        String(message.receiver) === userId;

      if (!belongsToConversation) return;

      setMessages((previous) =>
        mergeMessages(previous, [message])
      );

      if (String(message.sender) === userId) {
        setTyping(false);
      }
    }

    function handleRead(data) {
      if (String(data.readerId) !== userId) {
        return;
      }

      setMessages((previous) =>
        previous.map((message) => {
          const isOutgoing =
            String(message.receiver) === userId;

          const existedBeforeRead =
            new Date(message.createdAt) <=
            new Date(data.readAt);

          if (isOutgoing && existedBeforeRead) {
            return {
              ...message,
              isRead: true,
              readAt: data.readAt,
            };
          }

          return message;
        })
      );
    }

    function handleTypingStart(data) {
      if (String(data.senderId) !== userId) {
        return;
      }

      setTyping(true);

      clearTimeout(remoteTypingTimer.current);

      remoteTypingTimer.current = setTimeout(
        () => setTyping(false),
        2500
      );
    }

    function handleTypingStop(data) {
      if (String(data.senderId) === userId) {
        setTyping(false);
      }
    }

    socket.on("message:new", handleNewMessage);

    socket.on("message:read", handleRead);

    socket.on("typing:start", handleTypingStart);

    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.off("message:new", handleNewMessage);

      socket.off("message:read", handleRead);

      socket.off("typing:start", handleTypingStart);

      socket.off("typing:stop", handleTypingStop);

      clearTimeout(remoteTypingTimer.current);
    };
  }, [socket, userId]);

  // Mark received messages as read

  useEffect(() => {
    if (minimized || loading) return;

    const hasUnread = messages.some(
      (message) =>
        String(message.sender) === userId &&
        !message.isRead
    );

    if (!hasUnread) return;

    let cancelled = false;

    async function readMessages() {
      try {
        const result = await markAsRead(userId);

        if (cancelled) return;

        setMessages((previous) =>
          previous.map((message) => {
            if (
              String(message.sender) === userId &&
              new Date(message.createdAt) <=
                new Date(result.readAt)
            ) {
              return {
                ...message,
                isRead: true,
                readAt: result.readAt,
              };
            }

            return message;
          })
        );
      } catch (error) {
        console.error("Read receipt failed");
      }
    }

    readMessages();

    return () => {
      cancelled = true;
    };
  }, [messages, minimized, loading, userId]);

  // Scroll to latest message

  useEffect(() => {
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }

    if (!minimized) {
      bottomRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages, typing, minimized]);

  // Clean up typing indicator

  useEffect(() => {
    return () => {
      clearTimeout(typingTimer.current);

      if (socket?.connected) {
        socket.emit("typing:stop", {
          receiver: userId,
        });
      }
    };
  }, [socket, userId]);

  async function loadOlderMessages() {
    if (
      loadingOlder ||
      !hasMore ||
      !messages.length
    ) {
      return;
    }

    try {
      setLoadingOlder(true);

      const container = scrollRef.current;

      const oldHeight =
        container?.scrollHeight || 0;

      const data = await getMessages(
        userId,
        messages[0].createdAt
      );

      skipScroll.current = true;

      setMessages((previous) =>
        mergeMessages(previous, data.messages)
      );

      setHasMore(data.hasMore);

      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop =
            container.scrollHeight - oldHeight;
        }
      });
    } catch (error) {
      setError("Unable to load older messages");
    } finally {
      setLoadingOlder(false);
    }
  }

  function handleInput(event) {
    const value = event.target.value;

    setInput(value);

    if (!socket?.connected) return;

    clearTimeout(typingTimer.current);

    if (!value.trim()) {
      socket.emit("typing:stop", {
        receiver: userId,
      });

      return;
    }

    socket.emit("typing:start", {
      receiver: userId,
    });

    typingTimer.current = setTimeout(() => {
      socket.emit("typing:stop", {
        receiver: userId,
      });
    }, 1000);
  }

  async function handleSend(event) {
    event.preventDefault();

    const text = input.trim();

    if (!text || sending) return;

    try {
      setSending(true);
      setError("");

      // REST API saves the message.
      // Socket.IO delivers it in real time.

      const savedMessage = await sendMessage(
        userId,
        text
      );

      if (!active.current) return;

      setMessages((previous) =>
        mergeMessages(previous, [savedMessage])
      );

      setInput("");

      clearTimeout(typingTimer.current);

      if (socket?.connected) {
        socket.emit("typing:stop", {
          receiver: userId,
        });
      }
    } catch (error) {
      if (active.current) {
        setError(
          error.response?.data?.message ||
          "Message could not be confirmed. Check the conversation before retrying."
        );
      }
    } finally {
      if (active.current) {
        setSending(false);
      }
    }
  }

  function formatTime(date) {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <section
      className={`cs-chat-window ${
        minimized ? "cs-chat-minimized" : ""
      }`}
      aria-label={`Chat with ${activeUser.name}`}
    >
      {/* Chat header */}

      <header className="cs-chat-header">
        <div className="cs-chat-user">
          {activeUser.avatar ? (
            <img
              src={activeUser.avatar}
              alt=""
              className="cs-chat-avatar"
            />
          ) : (
            <div className="cs-chat-avatar fallback">
              {activeUser.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="cs-chat-user-info">
            <strong>{activeUser.name}</strong>

            <small>
              <span
                className={`cs-status-dot ${
                  connected ? "connected" : ""
                }`}
              />

              {typing
                ? "Typing..."
                : connected
                ? "Chat connected"
                : "Reconnecting..."}
            </small>
          </div>
        </div>

        <div className="cs-chat-header-actions">
          <button
            type="button"
            title={minimized ? "Maximize" : "Minimize"}
            onClick={() => setMinimized(!minimized)}
          >
            {minimized ? (
              <Maximize2 size={17} />
            ) : (
              <Minus size={19} />
            )}
          </button>

          <button
            type="button"
            title="Close chat"
            onClick={closeChat}
          >
            <X size={20} />
          </button>
        </div>
      </header>

      {!minimized && (
        <>
          {/* Message area */}

          <div
            className="cs-chat-messages"
            ref={scrollRef}
          >
            {hasMore && (
              <button
                className="cs-load-older"
                onClick={loadOlderMessages}
                disabled={loadingOlder}
              >
                {loadingOlder
                  ? "Loading..."
                  : "Load older messages"}
              </button>
            )}

            {loading && messages.length === 0 && (
              <div className="cs-chat-empty">
                Loading conversation...
              </div>
            )}

            {!loading && messages.length === 0 && (
              <div className="cs-chat-empty">
                <MessageCircle size={38} />

                <h4>Start a conversation</h4>

                <p>
                  Send a message to {activeUser.name}
                </p>
              </div>
            )}

            {messages.map((message) => {
              const isOwn =
                String(message.receiver) === userId;

              return (
                <div
                  key={message._id}
                  className={`cs-message-row ${
                    isOwn ? "own" : "received"
                  }`}
                >
                  <div className="cs-message-bubble">
                    <div className="cs-message-text">
                      {message.message}
                    </div>

                    <div className="cs-message-meta">
                      <span>
                        {formatTime(message.createdAt)}
                      </span>

                      {isOwn &&
                        (message.isRead ? (
                          <CheckCheck size={14} />
                        ) : (
                          <Check size={14} />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {typing && (
              <div className="cs-typing-indicator">
                <span />
                <span />
                <span />
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="cs-chat-error">
              {error}
            </div>
          )}

          {/* Message input */}

          <form
            className="cs-chat-input"
            onSubmit={handleSend}
          >
            <input
              type="text"
              value={input}
              onChange={handleInput}
              placeholder="Type a message..."
              maxLength={4000}
              autoComplete="off"
              disabled={sending}
            />

            <button
              type="submit"
              title="Send message"
              disabled={!input.trim() || sending}
            >
              <Send size={19} />
            </button>
          </form>
        </>
      )}
    </section>
  );
}