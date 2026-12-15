import {
    happyAgentInferenceDiscoveryImportable,
    happyAgentInferenceDiscoveryName,
    type HappyAgentInferenceDiscoveryItem,
    type HappyAgentInferenceDiscoverySnapshot,
    type HappyAgentInferenceDiscoveryStore,
    type HappyAgentThisComputerSnapshot,
} from "happy-desktop-state";
import type {
    HappyAgentThisComputerSettingsState,
    InferenceDiscoveryListProps,
    InferenceDiscoveryRow,
    InferenceDiscoveryRowState,
} from "happy-desktop-ui";

import { appVendorTile } from "./appVendorTile";

/** Why the reader can't import for whom, when the server says so. */
const TEAM_REFUSAL = "Your role can't add AI connections for the team.";
const PERSONAL_REFUSAL = "Your role can't add AI connections of your own.";

/** The app a subscription's sign-in belongs to, which signs out here once it is imported. */
function signInApp(item: HappyAgentInferenceDiscoveryItem): string {
    if (item.provider === "claude-code") return "Claude Code";
    if (item.provider === "codex") return "Codex";
    return item.providerName;
}

function rowState(item: HappyAgentInferenceDiscoveryItem): InferenceDiscoveryRowState {
    switch (item.result.kind) {
        case "checking":
        case "works":
        case "duplicate":
        case "imported":
            return { kind: item.result.kind };
        case "available":
            // Nothing is checked before it is imported: a subscription is a copied token.
            return item.kind === "oauth" || item.kind === "oauth_token"
                ? { kind: "token" }
                : { kind: "found" };
        case "failed":
            return { kind: "failed", message: item.result.message };
        case "unsupported":
            return { kind: "unsupported", reason: item.result.reason };
    }
}

function discoveryRow(
    item: HappyAgentInferenceDiscoveryItem,
    discovery: HappyAgentInferenceDiscoverySnapshot,
    here: string,
): InferenceDiscoveryRow {
    const token =
        item.result.kind === "available" && (item.kind === "oauth" || item.kind === "oauth_token");
    const pick = discovery.picks.get(item.id);
    const choosable =
        discovery.mode === "search" &&
        pick !== undefined &&
        happyAgentInferenceDiscoveryImportable(item);
    const name = happyAgentInferenceDiscoveryName(item);
    return {
        id: item.id,
        label: name.title,
        tile: {
            ...appVendorTile(
                item.kind === "aws_keys" ? "bedrock" : item.provider,
                item.kind === "oauth" || item.kind === "oauth_token",
            ),
            size: "small",
        },
        detail: [token ? "Imported token" : null, name.from || null].filter(Boolean).join(" · "),
        ...(item.source === "" ? {} : { source: item.source }),
        ...(token
            ? {
                  note: item.signsOut
                      ? `May stop working, and signs ${signInApp(item)} out on ${here}.`
                      : "May stop working. Signing in directly lasts.",
              }
            : {}),
        state: rowState(item),
        ...(choosable
            ? {
                  pick: {
                      selected: pick.selected,
                      scope: pick.scope,
                      ...(discovery.scopes.team ? {} : { teamRefusal: TEAM_REFUSAL }),
                      ...(discovery.scopes.personal ? {} : { personalRefusal: PERSONAL_REFUSAL }),
                  },
              }
            : {}),
    };
}

/** How many found items the reader chose to import. */
export function appInferenceDiscoveryChosen(
    discovery: HappyAgentInferenceDiscoverySnapshot,
): number {
    if (discovery.mode !== "search") return 0;
    return discovery.items.filter(
        (item) =>
            discovery.picks.get(item.id)?.selected === true &&
            happyAgentInferenceDiscoveryImportable(item),
    ).length;
}

/** Whether a search ran and found nothing the reader could import. */
export function appInferenceDiscoveryEmpty(
    discovery: HappyAgentInferenceDiscoverySnapshot,
): boolean {
    return (
        discovery.mode === "search" &&
        discovery.status === "done" &&
        discovery.sending === null &&
        !discovery.items.some(
            (item) =>
                happyAgentInferenceDiscoveryImportable(item) || item.result.kind === "checking",
        )
    );
}

/**
 * What the server found on this computer, as the checklist draws it, with
 * the reader's choices; nothing before this computer joined, or where the
 * server does not look.
 */
export function appInferenceDiscoveryProps(
    computer: HappyAgentThisComputerSnapshot,
    discovery: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
    here = "this computer",
): InferenceDiscoveryListProps | undefined {
    const joined = computer.state.kind === "connecting" || computer.state.kind === "connected";
    if (!joined || discovery.status === "unavailable") return undefined;
    const rows = discovery.items.map((item) => discoveryRow(item, discovery, here));
    const base = {
        rows,
        here,
        onSelectedChange: store.itemSelectedUpdate,
        onScopeChange: store.itemScopeUpdate,
    };
    const checking = discovery.items.some((item) => item.result.kind === "checking");
    if (discovery.sending === "search") return { ...base, status: "searching" };
    if (discovery.sending === "import") return { ...base, status: "importing" };
    switch (discovery.status) {
        case "unknown":
        case "none":
            return { ...base, status: "searching" };
        case "waiting":
            return { ...base, status: "waiting" };
        case "running":
            return { ...base, status: discovery.mode === "import" ? "importing" : "searching" };
        case "done":
            if (discovery.mode === "import")
                return { ...base, status: checking ? "importing" : "done" };
            return { ...base, status: checking ? "searching" : "ready" };
        case "failed":
            return {
                ...base,
                status: "failed",
                ...(discovery.error ? { error: discovery.error } : {}),
            };
    }
}

/** Where this computer stands, in Settings' words. */
export function appThisComputerSettingsState(
    computer: HappyAgentThisComputerSnapshot,
): HappyAgentThisComputerSettingsState {
    const { state } = computer;
    switch (state.kind) {
        case "none":
            return computer.pending
                ? { kind: "working", label: "Starting" }
                : computer.error
                  ? { kind: "failed", error: computer.error }
                  : { kind: "off" };
        case "installing":
            return {
                kind: "working",
                label:
                    state.progress === null
                        ? "Downloading"
                        : `Downloading ${String(Math.round(state.progress * 100))}%`,
            };
        case "starting":
            return { kind: "working", label: "Starting" };
        case "joining":
            return { kind: "working", label: "Joining" };
        case "connecting":
            return { kind: "connecting", ...(state.detail ? { detail: state.detail } : {}) };
        case "connected":
            return { kind: "connected" };
        case "revoked":
            return { kind: "revoked" };
        case "failed":
            return { kind: "failed", error: state.error };
    }
}
