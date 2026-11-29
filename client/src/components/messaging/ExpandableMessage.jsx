import { useState } from "react";
import { ChevronRight } from "lucide-react";
import MessageButton from "./MessageButton";
import "./messaging.css";

export default function ExpandableMessage({ user }) {
  const [expanded, setExpanded] = useState(false);

  const handleToggle = (e) => {
    e.preventDefault();
    e.stopPropagation();

    setExpanded((prev) => !prev);
  };

  return (
    <div
      className="cs-expandable-message"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={`cs-message-reveal ${
          expanded ? "expanded" : ""
        }`}
      >
        {expanded && <MessageButton user={user} />}
      </div>

      <button
        type="button"
        className={`cs-arrow-button ${
          expanded ? "rotated" : ""
        }`}
        onClick={handleToggle}
        aria-expanded={expanded}
        title="Show message option"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}