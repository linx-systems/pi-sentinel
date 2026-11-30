/**
 * Options page main component - manages Pi-hole instance configuration.
 * @module options/App
 */
import { useMemo, useState } from "preact/hooks";
import { InstanceList } from "./InstanceList";
import { createStorageExtensionCommands } from "~/utils/extension-commands";
import { logger } from "~/utils/logger";
import { CheckIcon, ErrorIcon, InfoIcon } from "~/utils/icons";
import { TIMEOUTS } from "~/utils/constants";

export function App() {
  const [message, setMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const commands = useMemo(
    () =>
      createStorageExtensionCommands({
        connectTimeoutMs: TIMEOUTS.CONNECTION_ATTEMPT,
        onError: (error) =>
          logger.error("[PiSentinel] Storage command cleanup failed:", error),
      }),
    [],
  );

  const handleMessage = (msg: {
    type: "success" | "error" | "info";
    text: string;
  }) => {
    setMessage(msg);
    // Auto-clear success and info messages after 5 seconds
    if (msg.type !== "error") {
      setTimeout(() => setMessage(null), 5000);
    }
  };

  return (
    <div>
      <header class="header">
        <img src="../icons/icon-48.svg" alt="" class="logo" />
        <h1>PiSentinel settings</h1>
      </header>

      {message && (
        <div
          class={`callout status-message ${message.type}`}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.type === "success" && <CheckIcon />}
          {message.type === "error" && <ErrorIcon />}
          {message.type === "info" && <InfoIcon />}
          <span class="status-message-text">{message.text}</span>
          <button
            class="icon-btn message-dismiss"
            onClick={() => setMessage(null)}
            title="Dismiss"
            aria-label="Dismiss message"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      <InstanceList commands={commands} onMessage={handleMessage} />

      <footer class="footer">
        <p>
          PiSentinel v0.0.5 ·{" "}
          <a
            href="https://github.com/linx-systems/pi-sentinel"
            target="_blank"
            rel="noopener"
          >
            GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
