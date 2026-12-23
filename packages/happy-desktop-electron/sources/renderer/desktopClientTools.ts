import {
    appClientToolsWindowCreate,
    viewersActivityCreate,
    type AppClientToolsHost,
} from "happy-desktop-app";
import {
    HAPPY_AGENT_CLIENT_TOOLS,
    happyAgentClientToolsAllowedStoreCreate,
    happyAgentClientToolsStoreCreate,
    type HappyAgentClientToolsAllowedDocument,
    type HappyAgentClientToolsAllowedPersistence,
    type HappyAgentClientToolsAllowedStore,
    type HappyAgentClientToolsConnection,
    type HappyAgentClientToolsStore,
} from "happy-desktop-state";
import { desktopOs } from "./desktopAnalytics";
import { desktopDeviceId } from "./desktopEnvironment";

declare const __HAPPY_RENDERER_VERSION__: string;

const CLIENT_TOOLS_KEY = "happy.client-tools-allowed.v1";
const PLATFORMS = { linux: "linux", mac: "macos", win: "windows" } as const;

/**
 * Where this machine keeps the tools the person chose Always allow for, by
 * connection. Every window reads the one record, and a window whose storage is
 * denied asks every time.
 */
function clientToolsAllowedPersistence(): HappyAgentClientToolsAllowedPersistence {
    return {
        read() {
            try {
                const value = localStorage.getItem(CLIENT_TOOLS_KEY);
                return value
                    ? (JSON.parse(value) as HappyAgentClientToolsAllowedDocument)
                    : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(CLIENT_TOOLS_KEY, JSON.stringify(document));
            } catch {
                // Nothing kept is nothing allowed: the person is asked again.
            }
        },
        subscribe(listener) {
            // Sent only to the other windows, so this one never hears its own write.
            const receive = (event: StorageEvent): void => {
                if (event.key === CLIENT_TOOLS_KEY || event.key === null) listener();
            };
            window.addEventListener("storage", receive);
            return () => window.removeEventListener("storage", receive);
        },
    };
}

/** What this window needs to do one connection's tools: all but the connection itself. */
export interface DesktopClientToolsHost extends Omit<
    AppClientToolsHost,
    "happyAgentId" | "happyAgents" | "externalLinkOpen"
> {
    /** Read when it is needed: a connection may open while its directory is still being made. */
    readonly happyAgents: () => AppClientToolsHost["happyAgents"];
}

export interface DesktopClientTools {
    /** This window's own name, as it registers and as its requests say. */
    readonly clientId: string;
    readonly store: HappyAgentClientToolsStore;
    readonly allowed: HappyAgentClientToolsAllowedStore;
    follow(
        happyAgentId: string,
        source: Omit<HappyAgentClientToolsConnection, "window">,
        host: DesktopClientToolsHost,
    ): () => void;
    dispose(): void;
}

/**
 * This window as something agents can act in: one client, named anew each time
 * the page loads, registered with every connection whose server takes one.
 */
export function desktopClientToolsCreate(input: {
    /** Opens an address in the machine's own browser; absent in a browser tab, which opens another. */
    readonly externalOpen?: (url: string) => Promise<void>;
}): DesktopClientTools {
    const allowed = happyAgentClientToolsAllowedStoreCreate(
        HAPPY_AGENT_CLIENT_TOOLS,
        clientToolsAllowedPersistence(),
    );
    const web = window.happyDesktop === undefined;
    const clientId = crypto.randomUUID();
    const store = happyAgentClientToolsStoreCreate({
        catalog: HAPPY_AGENT_CLIENT_TOOLS,
        allowed,
        clientId,
        device: {
            deviceId: desktopDeviceId(),
            deviceKind: web ? "web" : "desktop",
            platform: web ? "web" : PLATFORMS[desktopOs()],
            appVersion: __HAPPY_RENDERER_VERSION__,
        },
        activity: viewersActivityCreate(),
    });
    return {
        clientId,
        store,
        allowed,
        follow: (happyAgentId, source, host) =>
            store.connectionFollow(happyAgentId, {
                ...source,
                window: appClientToolsWindowCreate({
                    ...host,
                    happyAgentId,
                    happyAgents: {
                        get: () => host.happyAgents().get(),
                        subscribe: (listener) => host.happyAgents().subscribe(listener),
                        happyAgentActivate: (id) => host.happyAgents().happyAgentActivate(id),
                    },
                    externalLinkOpen: input.externalOpen ?? tabOpen,
                }),
            }),
        dispose: () => store[Symbol.dispose](),
    };
}

/** Opens a tab with no way back to this one, or says that the browser kept it shut. */
function tabOpen(url: string): void {
    const tab = window.open("", "_blank");
    if (!tab) throw new Error("The person's browser blocked the new tab.");
    tab.opener = null;
    tab.location.replace(url);
}
