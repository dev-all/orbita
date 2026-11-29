"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleAlert, Info, X } from "lucide-react";

export type Notice = {
  tone: "success" | "error" | "info";
  title: string;
  description: string;
};

export function Notification({
  notice,
  onDismiss,
}: {
  notice: Notice;
  onDismiss: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (notice.tone === "error" || hovered || focused) return;
    const timer = window.setTimeout(onDismiss, 8000);
    return () => window.clearTimeout(timer);
  }, [notice, hovered, focused, onDismiss]);
  const Icon =
    notice.tone === "success"
      ? CircleCheck
      : notice.tone === "error"
        ? CircleAlert
        : Info;

  return (
    <div
      className={`notification notification--${notice.tone}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <span className="notification-icon">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div
        className="notification-copy"
        role={notice.tone === "error" ? "alert" : "status"}
        aria-atomic="true"
      >
        <strong>{notice.title}</strong>
        <p>{notice.description}</p>
      </div>
      <button
        type="button"
        className="notification-close"
        aria-label="Cerrar notificación"
        onClick={onDismiss}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
