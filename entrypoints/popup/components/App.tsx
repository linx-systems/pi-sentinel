/**
 * Popup main component - displays Pi-hole stats and blocking toggle.
 * @module popup/App
 */
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import browser from "webextension-polyfill";
import { StatsCard } from "./StatsCard";
import { BlockingToggle } from "./BlockingToggle";
import { InstanceSelector } from "~/components/InstanceSelector";
import { DomainIcon, ExternalLinkIcon, SettingsIcon } from "~/utils/icons";
import { DEFAULTS } from "~/utils/constants";
import { formatNumber } from "~/utils/utils";
import { logger } from "~/utils/logger";
import { createRuntimeExtensionCommands } from "~/utils/extension-commands";
import type { PersistedInstances, PiHoleInstance } from "~/utils/types";
import { useExtensionState } from "~/utils/hooks/useExtensionState";

type ViewState = "loading" | "not-configured" | "connected" | "error";

interface SidePanelApi {
  open(options: { windowId?: number }): Promise<void>;
}

function hasSidePanelApi(value: object): value is { sidePanel: SidePanelApi } {
  return (
    "sidePanel" in value &&
    typeof value.sidePanel === "object" &&
    value.sidePanel !== null &&
    "open" in value.sidePanel &&
    typeof value.sidePanel.open === "function"
  );
}

const commands = createRuntimeExtensionCommands();

export function App() {
  // Use shared extension state hook
  const { state, isLoading, error: stateError, refetch } = useExtensionState();
  const [viewState, setViewState] = useState<ViewState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [instances, setInstances] = useState<PiHoleInstance[]>([]);
  const [activeInstanceId, setActiveInstanceId] = useState<string | null>(null);
  const [instancesLoaded, setInstancesLoaded] = useState(false);
  const hasInstances = instances.length > 0;
  const lastStatsRequest = useRef<{ key: string; at: number } | null>(null);

  // Update viewState based on extension state
  useEffect(() => {
    if (isLoading || !instancesLoaded) {
      setViewState("loading");
      return;
    }

    if (stateError) {
      setViewState("error");
      setError(stateError);
      return;
    }

    if (state?.isConnected) {
      setViewState("connected");
    } else if (state?.connectionError) {
      setViewState("error");
      setError(state.connectionError);
    } else {
      setViewState("not-configured");
    }
  }, [
    state,
    isLoading,
    stateError,
    hasInstances,
    activeInstanceId,
    instancesLoaded,
  ]);

  useEffect(() => {
    if (!instancesLoaded || !state?.isConnected) return;
    if (hasInstances && activeInstanceId === null) return;

    const key = activeInstanceId ?? "all";
    const now = Date.now();
    const lastUpdated = state?.statsLastUpdated || 0;
    const statsStale = now - lastUpdated > DEFAULTS.CACHE_TTL;
    const lastRequest = lastStatsRequest.current;
    const requestExpired =
      !lastRequest ||
      lastRequest.key !== key ||
      now - lastRequest.at > DEFAULTS.CACHE_TTL;

    if (statsStale && requestExpired) {
      lastStatsRequest.current = { key, at: now };
      void commands
        .getStats()
        .catch((err) => logger.debug("Failed to fetch stats for popup:", err));
      void commands
        .getBlockingStatus()
        .catch((err) =>
          logger.debug("Failed to fetch blocking status for popup:", err),
        );
    }
  }, [
    instancesLoaded,
    state?.isConnected,
    state?.statsLastUpdated,
    hasInstances,
    activeInstanceId,
  ]);

  const loadInstances = useCallback(async () => {
    let config: PersistedInstances | null = null;

    try {
      const response = await commands.getInstances();

      if (response.success) {
        config = response.data;
      } else {
        logger.error("Failed to fetch instances:", response.error);
      }
    } catch (err) {
      logger.error("Failed to fetch instances:", err);
    }

    if (config && config.instances.length > 0) {
      setInstances(config.instances);
      setActiveInstanceId(config.activeInstanceId ?? null);
    }
    setInstancesLoaded(true);
  }, []);

  // Fetch instance config on mount and when instance list changes
  useEffect(() => {
    loadInstances();

    const handleMessage = (message: unknown) => {
      const msg = message as { type: string };
      if (msg.type === "INSTANCES_UPDATED") {
        loadInstances();
      }
    };

    browser.runtime.onMessage.addListener(handleMessage);
    return () => browser.runtime.onMessage.removeListener(handleMessage);
  }, [loadInstances]);

  const openOptions = () => {
    browser.runtime.openOptionsPage();
  };

  const openSidebar = async () => {
    try {
      if (import.meta.env.FIREFOX) {
        await browser.sidebarAction.open();
      } else {
        // Chrome/Edge: use sidePanel API
        const window = await browser.windows.getCurrent();
        if (!hasSidePanelApi(browser)) {
          throw new Error("Browser side panel API is unavailable");
        }
        await browser.sidePanel.open({ windowId: window.id });
      }
    } catch {
      // Fallback: open sidebar panel in new tab
      const page = import.meta.env.FIREFOX
        ? "sidebar/sidebar.html"
        : "sidepanel/sidepanel.html";
      browser.tabs.create({
        url: browser.runtime.getURL(page),
      });
    }
  };

  const effectiveInstance = activeInstanceId
    ? instances.find((instance) => instance.id === activeInstanceId)
    : instances.length === 1
      ? instances[0]
      : null;
  const adminUrl = effectiveInstance?.piholeUrl ?? null;
  const showAdminLink =
    Boolean(adminUrl) && (activeInstanceId !== null || instances.length === 1);

  const openAdminPage = () => {
    if (adminUrl) {
      browser.tabs.create({ url: `${adminUrl}/admin` });
    }
  };

  const header = (actions: ComponentChildren) => (
    <header class="header">
      <h1>
        <img src="../icons/icon-32.svg" alt="" class="logo" />
        PiSentinel
      </h1>
      <div class="header-actions">
        {actions}
        <button
          class="icon-btn settings-btn"
          onClick={openOptions}
          title="Settings"
          aria-label="Settings"
        >
          <SettingsIcon />
        </button>
      </div>
    </header>
  );

  if (viewState === "loading") {
    return (
      <div class="loading" role="status">
        <div class="spinner" />
        <span>Loading…</span>
      </div>
    );
  }

  if (viewState === "not-configured") {
    return (
      <div>
        {header(null)}
        <div class="not-configured">
          <h2>Connect a Pi-hole</h2>
          <p>
            Add your Pi-hole's address in settings to see its stats and turn
            blocking on or off from here.
          </p>
          <button class="btn btn-primary config-btn" onClick={openOptions}>
            Open settings
          </button>
        </div>
      </div>
    );
  }

  if (viewState === "error") {
    return (
      <div>
        {header(null)}
        <div class="error-state" role="alert">
          <h2>Can't connect to Pi-hole</h2>
          <p class="message">{error || "Connection error"}</p>
          <div class="error-actions">
            <button class="btn btn-primary retry-btn" onClick={refetch}>
              Retry
            </button>
            <button class="btn btn-secondary config-btn" onClick={openOptions}>
              Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleInstanceChange = (instanceId: string | null) => {
    setActiveInstanceId(instanceId);
    // Trust STATE_UPDATED broadcast from background via useExtensionState hook
    // Background handles connection, stats refresh, and broadcasts state updates
  };

  return (
    <div>
      {header(
        <InstanceSelector onInstanceChange={handleInstanceChange} compact />,
      )}

      <div
        class={`status-indicator ${state?.isConnected ? "connected" : "disconnected"}`}
        role="status"
      >
        <span class="status-dot" />
        <span>{state?.isConnected ? "Connected" : "Disconnected"}</span>
      </div>

      <BlockingToggle
        enabled={state?.blockingEnabled ?? true}
        timer={state?.blockingTimer ?? null}
      />

      {state?.stats && (
        <dl class="stats-grid">
          <StatsCard
            label="Queries"
            value={formatNumber(state.stats.queries.total)}
          />
          <StatsCard
            label="Blocked"
            value={formatNumber(state.stats.queries.blocked)}
          />
          <StatsCard
            label="Block rate"
            value={`${state.stats.queries.percent_blocked.toFixed(1)}%`}
          />
          <StatsCard
            label="Active clients"
            value={state.stats.clients.active.toString()}
          />
        </dl>
      )}

      <footer class="footer">
        <button type="button" class="footer-link" onClick={openSidebar}>
          <DomainIcon />
          Domains on this page
        </button>
        {showAdminLink && (
          <button type="button" class="footer-link" onClick={openAdminPage}>
            Pi-hole admin
            <ExternalLinkIcon />
          </button>
        )}
      </footer>
    </div>
  );
}
