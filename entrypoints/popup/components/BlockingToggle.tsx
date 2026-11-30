import { useEffect, useState } from "preact/hooks";
import { createRuntimeExtensionCommands } from "~/utils/extension-commands";
import { DISABLE_TIMERS } from "~/utils/constants";

interface BlockingToggleProps {
  enabled: boolean;
  timer: number | null;
}

const commands = createRuntimeExtensionCommands();

export function BlockingToggle({ enabled, timer }: BlockingToggleProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showTimers, setShowTimers] = useState(false);
  const [remainingTime, setRemainingTime] = useState<number | null>(timer);

  // Update remaining time when timer prop changes
  useEffect(() => {
    setRemainingTime(timer);
  }, [timer]);

  // Countdown timer
  useEffect(() => {
    if (!remainingTime || remainingTime <= 0 || enabled) return;

    const interval = setInterval(() => {
      setRemainingTime((prev) => {
        if (!prev || prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [remainingTime, enabled]);

  const handleToggle = async () => {
    if (enabled) {
      // Show timer options when disabling
      setShowTimers(true);
    } else {
      // Re-enable blocking
      setIsLoading(true);
      try {
        await commands.setBlocking({ enabled: true });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDisableWithTimer = async (seconds: number) => {
    setIsLoading(true);
    setShowTimers(false);
    try {
      await commands.setBlocking({
        enabled: false,
        timer: seconds || undefined,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimer = (seconds: number): string => {
    if (seconds < 60) return `${Math.round(seconds)}s remaining`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}m remaining`;
    return `${Math.round(seconds / 3600)}h remaining`;
  };

  const remaining =
    !enabled && remainingTime && remainingTime > 0 ? remainingTime : null;

  return (
    <section
      class={`blocking-section ${enabled ? "is-on" : "is-off"}`}
      aria-label="Ad blocking"
    >
      <div class="blocking-header">
        <div class="blocking-text">
          <span class="label">
            {enabled ? "Blocking is on" : "Blocking is off"}
          </span>
          {remaining !== null ? (
            <span class="timer-info">{formatTimer(remaining)}</span>
          ) : (
            !enabled && (
              <span class="blocking-hint">
                Ads and trackers are not blocked
              </span>
            )
          )}
        </div>
        <button
          class={`toggle ${enabled ? "active" : "disabled-state"}`}
          onClick={handleToggle}
          disabled={isLoading}
          role="switch"
          aria-checked={enabled}
          aria-label="Blocking"
          title={enabled ? "Turn off blocking" : "Turn on blocking"}
        />
      </div>

      {showTimers && (
        <div class="timer-section">
          <div class="timer-section-header">
            <span class="label">Turn off blocking for</span>
            <button
              type="button"
              class="btn btn-ghost btn-small"
              onClick={() => setShowTimers(false)}
              disabled={isLoading}
            >
              Cancel
            </button>
          </div>
          <div class="timer-buttons">
            {DISABLE_TIMERS.map(({ label, value }) => (
              <button
                key={value}
                class="timer-btn"
                onClick={() => handleDisableWithTimer(value)}
                disabled={isLoading}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
