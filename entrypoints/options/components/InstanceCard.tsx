import type { ConnectInstanceFailure } from "~/utils/connection-failure";
import type { PiHoleInstance, InstanceState } from "~/utils/types";

interface InstanceCardProps {
  instance: PiHoleInstance;
  state: InstanceState | null;
  connectionFailure?: ConnectInstanceFailure | null;
  isActive: boolean;
  isConnecting?: boolean;
  isConnectionFlowActive?: boolean;
  onEdit: (instance: PiHoleInstance) => void;
  onDelete: (instanceId: string) => void;
  onConnect: (instanceId: string) => void;
  onDisconnect: (instanceId: string) => void;
  onSetActive: (instanceId: string) => void;
}

export function InstanceCard({
  instance,
  state,
  connectionFailure = null,
  isActive,
  isConnecting = false,
  isConnectionFlowActive = false,
  onEdit,
  onDelete,
  onConnect,
  onDisconnect,
  onSetActive,
}: InstanceCardProps) {
  const isConnected = state?.isConnected ?? false;
  const displayName = instance.name || extractHostname(instance.piholeUrl);

  const httpsNetworkGuidance = getHttpsNetworkGuidance(
    instance.piholeUrl,
    connectionFailure,
  );
  return (
    <section
      class={`instance-card ${isActive ? "active" : ""}`}
      aria-label={displayName}
    >
      <div class="instance-card-header">
        <div class="instance-info">
          <h3 class="instance-name">{displayName}</h3>
          <span class="instance-url mono">{instance.piholeUrl}</span>
        </div>
        <div class="instance-status">
          {isActive && <span class="tag accent active-indicator">Active</span>}
          <span
            class={`tag status-badge ${isConnected ? "ok connected" : "disconnected"}`}
          >
            <span class="status-dot" aria-hidden="true" />
            {isConnected ? "Connected" : "Not connected"}
          </span>
        </div>
      </div>
      {!isConnected &&
        (httpsNetworkGuidance ||
          connectionFailure ||
          state?.connectionError) && (
          <div class="callout error instance-error" role="alert">
            <ErrorIcon />
            {httpsNetworkGuidance ? (
              <div class="instance-error-body">
                <p>
                  Chrome could not establish the HTTPS connection. The
                  certificate may need to be trusted, or the Pi-hole may be
                  unavailable.
                </p>
                <a
                  class="btn btn-small btn-secondary"
                  href={httpsNetworkGuidance.hostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Host
                </a>
              </div>
            ) : (
              (connectionFailure?.message ?? state?.connectionError)
            )}
          </div>
        )}

      {isConnected && state?.stats && (
        <dl class="instance-stats">
          <div class="stat-item">
            <dt class="stat-label">Queries</dt>
            <dd class="stat-value num">
              {formatNumber(state.stats.queries.total)}
            </dd>
          </div>
          <div class="stat-item">
            <dt class="stat-label">Blocked</dt>
            <dd class="stat-value num">
              {formatNumber(state.stats.queries.blocked)}
            </dd>
          </div>
          <div class="stat-item">
            <dt class="stat-label">Block rate</dt>
            <dd class="stat-value num">
              {state.stats.queries.percent_blocked.toFixed(1)}%
            </dd>
          </div>
        </dl>
      )}

      <div class="instance-card-actions">
        {isConnected ? (
          <button
            class="btn btn-small btn-secondary"
            onClick={() => onDisconnect(instance.id)}
          >
            Disconnect
          </button>
        ) : (
          <button
            class="btn btn-small btn-primary"
            disabled={isConnecting || isConnectionFlowActive}
            onClick={() => onConnect(instance.id)}
          >
            {isConnecting ? "Connecting..." : "Connect"}
          </button>
        )}

        {!isActive && (
          <button
            class="btn btn-small btn-secondary"
            onClick={() => onSetActive(instance.id)}
            title="Set as active Pi-hole"
          >
            Make active
          </button>
        )}

        <span class="instance-card-actions-spacer" />

        <button
          class="btn btn-small btn-ghost"
          onClick={() => onEdit(instance)}
          title="Edit"
          aria-label={`Edit ${displayName}`}
        >
          <EditIcon />
          Edit
        </button>

        <button
          class="btn btn-small btn-danger-ghost"
          onClick={() => onDelete(instance.id)}
          title="Delete"
          aria-label={`Delete ${displayName}`}
        >
          <DeleteIcon />
          Delete
        </button>
      </div>
    </section>
  );
}

function getHttpsNetworkGuidance(
  instanceUrl: string,
  failure: ConnectInstanceFailure | null,
): { hostUrl: string } | null {
  if (failure?.kind !== "network") return null;

  try {
    const url = new URL(instanceUrl);
    return url.protocol === "https:" ? { hostUrl: url.origin } : null;
  } catch {
    return null;
  }
}

function extractHostname(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname;
  } catch {
    return url;
  }
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return num.toString();
}

function ErrorIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
