import type {
    HappyAgentInferenceDiscoveryItem,
    HappyAgentInferenceDiscoverySnapshot,
    HappyAgentInferenceDiscoveryStore,
    HappyAgentThisComputerSnapshot,
} from "happy-desktop-state";
import type {
    HappyAgentThisComputerSettingsState,
    InferenceDiscoveryListProps,
    InferenceDiscoveryRow,
} from "happy-desktop-ui";

/** The app a subscription's sign-in belongs to, which signs out here once it is used elsewhere. */
function signInApp(item: HappyAgentInferenceDiscoveryItem): string {
    if (item.provider === "claude-code") return "Claude Code";
    if (item.provider === "codex") return "Codex";
    return item.providerName;
}

function discoveryRow(
    item: HappyAgentInferenceDiscoveryItem,
    adopting: ReadonlySet<string>,
): InferenceDiscoveryRow {
    const found = [item.account, item.source].filter(Boolean).join(" · ");
    switch (item.result.kind) {
        case "configured":
            return { id: item.id, label: item.label, detail: found, state: { kind: "added" } };
        case "duplicate":
            return { id: item.id, label: item.label, detail: found, state: { kind: "duplicate" } };
        case "checking":
            return { id: item.id, label: item.label, detail: found, state: { kind: "checking" } };
        case "available":
            return {
                id: item.id,
                label: item.label,
                detail: [
                    item.account,
                    item.result.reason || `${signInApp(item)} here will need to sign in again`,
                ]
                    .filter(Boolean)
                    .join(" · "),
                state: { kind: "available", busy: adopting.has(item.id) },
            };
        case "failed":
            return {
                id: item.id,
                label: item.label,
                detail: found,
                state: { kind: "failed", message: item.result.message },
            };
        case "unsupported":
            return {
                id: item.id,
                label: item.label,
                detail: found,
                state: { kind: "unsupported", reason: item.result.reason },
            };
    }
}

/**
 * What the server found on this computer, as the list draws it; nothing
 * before this computer joined, or where the server does not search.
 */
export function appInferenceDiscoveryProps(
    computer: HappyAgentThisComputerSnapshot,
    discovery: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
): InferenceDiscoveryListProps | undefined {
    const joined = computer.state.kind === "connecting" || computer.state.kind === "connected";
    if (!joined || discovery.status === "unavailable") return undefined;
    const rows = discovery.items.map((item) => discoveryRow(item, discovery.adopting));
    const onUse = (id: string) => store.itemAdopt(id);
    if (!computer.credentialDiscovery) return { status: "off", rows, onUse };
    const checking = discovery.items.some((item) => item.result.kind === "checking");
    switch (discovery.status) {
        case "unknown":
        case "running":
            return { status: "searching", rows, onUse };
        case "none":
        case "waiting":
            return { status: discovery.starting ? "searching" : "waiting", rows, onUse };
        case "done":
            return { status: checking ? "searching" : "done", rows, onUse };
        case "failed":
            return {
                status: "failed",
                rows,
                onUse,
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
