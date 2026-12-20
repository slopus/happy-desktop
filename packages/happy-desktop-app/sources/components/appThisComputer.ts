import { t } from "happy-desktop-i18n";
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
        detail: [token ? t().app.thisComputer.importedToken : null, name.from || null]
            .filter(Boolean)
            .join(" · "),
        ...(item.source === "" ? {} : { source: item.source }),
        ...(token
            ? {
                  note: item.signsOut
                      ? t().app.thisComputer.tokenSignsOut({ app: signInApp(item), here })
                      : t().app.thisComputer.tokenMayStop,
              }
            : {}),
        state: rowState(item),
        ...(choosable
            ? {
                  pick: {
                      selected: pick.selected,
                      scope: pick.scope,
                      ...(discovery.scopes.team
                          ? {}
                          : { teamRefusal: t().app.thisComputer.teamRefusal }),
                      ...(discovery.scopes.personal
                          ? {}
                          : { personalRefusal: t().app.thisComputer.personalRefusal }),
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
    here = t().app.thisComputer.here,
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
                ? { kind: "working", label: t().app.thisComputer.starting }
                : computer.error
                  ? { kind: "failed", error: computer.error }
                  : { kind: "off" };
        case "starting":
            return { kind: "working", label: t().app.thisComputer.starting };
        case "joining":
            return { kind: "working", label: t().app.thisComputer.joining };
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
