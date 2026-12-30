import type { ServerRemoteCredential, SignInAnswer } from "./serverRemoteAuthorization.js";

/** Private ownership metadata; no provider payload or credential is remembered here. */
export interface RendererLiveAttempt {
    readonly id: string;
    readonly windowId: string;
    readonly connectionId?: string;
}

/**
 * Launch argument naming the cross-origin renderer the utility lets in before
 * any daemon backs it, followed directly by that origin.
 */
export const rendererUtilityOriginArgument = "--happy-agent-renderer-origin=";

/** Fixed labels only. Never put a URL, proxy address, header or exception in the console. */
export type RendererNetworkFailure =
    | "Cloud proxy lookup failed"
    | "Cloud proxy connection failed"
    | "Cloud proxy requires authentication"
    | "Cloud DNS lookup failed"
    | "Cloud TLS verification failed"
    | "Cloud connection timed out"
    | "Cloud connection failed";

/**
 * One artifact version, one version of the artifact a task holds, or one
 * version of a vault's `.artifact` file, that a Happy Cloud connection's
 * window asks to open as a site of its own. A task's artifact goes by its
 * agent's ID, which a catalog artifact may have too: the kind tells them apart.
 */
export type RendererCloudSite =
    | { readonly kind: "artifact"; readonly artifactId: string; readonly version: number }
    | { readonly kind: "task-artifact"; readonly agentId: string; readonly version: number }
    | {
          readonly kind: "vault";
          readonly surfaceId: string;
          readonly fileId: string;
          readonly version: number;
      };

/** Private main <-> utility-process protocol. Neither side sends this to Chromium. */
export type RendererUtilityInput =
    | { readonly type: "cloud-route"; readonly requestId: number; readonly routes?: string }
    | {
          readonly type: "backing";
          readonly id: number;
          readonly bridgeUrl: string;
          readonly terminalCapability: string;
          readonly transport: { readonly socketPath: string; readonly token: string };
          readonly allowedOrigin?: string;
      }
    | { readonly type: "detach"; readonly id: number }
    | { readonly type: "live-window-start"; readonly windowId: string }
    | { readonly type: "live-window-close"; readonly windowId: string }
    | {
          readonly type: "live-attempt-reserved";
          readonly reservationId: number;
          readonly allowed: boolean;
      }
    | {
          readonly type: "live-attempt-restore";
          readonly attempt: RendererLiveAttempt;
          readonly disposed: boolean;
      }
    /**
     * Every team server's current access token with the address it is bound
     * to, by connection ID, replacing the last set. Refresh tokens stay in
     * main and are never sent here.
     */
    | {
          readonly type: "remote-tokens";
          readonly tokens: Readonly<Record<string, ServerRemoteCredential>>;
      }
    /** Main's answer to one `remote-refresh`: the credential to retry with, if any. */
    | {
          readonly type: "remote-refreshed";
          readonly requestId: number;
          readonly credential?: ServerRemoteCredential;
      }
    /** Main opened the site one `cloud-site-open` asked for, at `url`. */
    | { readonly type: "cloud-site-opened"; readonly requestId: number; readonly url: string }
    /** Main could not open it, with the status and reason the window is told. */
    | {
          readonly type: "cloud-site-refused";
          readonly requestId: number;
          readonly status: number;
          readonly error: string;
      };

export type RendererUtilityOutput =
    | { readonly type: "heartbeat" }
    | { readonly type: "cloud-route-resolve"; readonly requestId: number; readonly url: string }
    | { readonly type: "network-failure"; readonly reason: RendererNetworkFailure }
    | {
          readonly type: "ready";
          readonly port: number;
          readonly username: string;
          readonly password: string;
      }
    | { readonly type: "attached"; readonly id: number }
    | { readonly type: "unavailable"; readonly id: number }
    | {
          readonly type: "live-attempt-reserve";
          readonly reservationId: number;
          readonly backingId: number;
          readonly attempt: RendererLiveAttempt;
      }
    /**
     * A team server refused `rejected` through the daemon: main refreshes the
     * sign-in once and answers with `remote-refreshed`.
     */
    | {
          readonly type: "remote-refresh";
          readonly requestId: number;
          readonly connectionId: string;
          readonly rejected?: string;
      }
    /** The server refused `rejected` again after a refresh: the person must sign in. */
    | {
          readonly type: "remote-sign-in-required";
          readonly connectionId: string;
          readonly rejected: string;
          readonly answer?: SignInAnswer;
      }
    /**
     * A Happy Cloud connection's window asks for one of its sites. Main holds
     * the sites and the sign-in, and needs no Happy Agent to open one; it
     * answers with `cloud-site-opened` or `cloud-site-refused`.
     */
    | {
          readonly type: "cloud-site-open";
          readonly requestId: number;
          readonly connectionId: string;
          readonly site: RendererCloudSite;
      }
    /** The roster no longer names `serverUrl` for the connection: its sign-in ends. */
    | {
          readonly type: "remote-server-moved";
          readonly connectionId: string;
          readonly serverUrl: string;
      }
    | { readonly type: "debug"; readonly text: string };
