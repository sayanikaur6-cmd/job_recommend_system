import { MessageCircle } from "lucide-react";
import { useChat } from "../../context/ChatContext";
import "./messaging.css";

export default function MessageButton({
  user,
  showText = false,
}) {
  const { openChat } = useChat();

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    console.log("Message button clicked");
    console.log("Selected user:", user);

    if (!user?._id && !user?.id) {
      console.error("Connected user ID is missing");
      return;
    }

    openChat(user);
  };

  return (
    <button
      type="button"
      className="cs-message-button"
      title="Send message"
      onClick={handleClick}
    >
      <MessageCircle size={18} />

      {showText && <span>Message</span>}
    </button>
  );
}