import type { GenUiRenderDocument } from "happy-desktop-client";

/*
 * GenUI Forms: every way Happy asks a person for something — an agent's
 * question, a sandbox escalation, joining a private computer, applying
 * handbook pages, a secret — as one record with one lifecycle, served by
 * happy-cluster (`/v0/forms`, `/v0/agents/{id}/forms`, events `form.created`,
 * `form.updated`, `form.resolved`).
 *
 * The server owns every field. `topLabel` is shown verbatim, the tray order
 * is the server's, and security styling comes only from `origin: "system"`
 * with `security: true`, never from anything an agent can write.
 */

declare const happyAgentFormIdBrand: unique symbol;
export type HappyAgentFormId = string & { readonly [happyAgentFormIdBrand]: true };

export function happyAgentFormId(value: string): HappyAgentFormId {
    return value as HappyAgentFormId;
}

/** `system` forms are raised by happy-cluster's own code; only they may carry `security`. */
export type HappyAgentFormOrigin = "agent" | "system";

/** An open set on the wire: a kind this build does not know reads as `other`. */
export type HappyAgentFormKind =
    | "question"
    | "form"
    | "permission"
    | "join_computer"
    | "handbook_apply"
    | "secret"
    | "plugin_setup"
    | "purchase"
    | "other";

/** An open set on the wire: a category this build does not know reads as `general`. */
export type HappyAgentFormCategory = "security" | "development" | "general";
export type HappyAgentFormSeverity = "critical" | "normal" | "low";
export type HappyAgentFormUrgency = "urgent" | "normal";
export type HappyAgentFormStatus = "pending" | "answered" | "expired" | "canceled" | "superseded";

/** How a settled form ended, as the server says it; `null` while it waits. */
export type HappyAgentFormOutcome =
    | "approved"
    | "denied"
    | "applied"
    | "dismissed"
    | "answered"
    | "expired"
    | "canceled"
    | "superseded";

/** What Happy does with the answer itself, with what the card may show of it. */
export interface HappyAgentFormServerAction {
    readonly type: string;
    /** A `join_computer` form's computer, by the name the form shows. */
    readonly computerName: string | null;
}

/** One of the form's submit elements, for a one-line row; an unknown style reads as `secondary`. */
export interface HappyAgentFormAction {
    readonly id: string;
    readonly label: string;
    readonly style: "primary" | "secondary" | "destructive";
}

export type HappyAgentFormPlatform = "desktop" | "ios" | "android" | "web" | "unknown";

/** The device an answer came from, for the audit trail. */
export interface HappyAgentFormDevice {
    readonly deviceId: string;
    readonly platform: HappyAgentFormPlatform;
    readonly appVersion: string;
    /** What the person calls it, such as "Steve’s iPhone". */
    readonly name: string | null;
}

/** An answer as Gen UI forms record it (FORMS.md): a string, a boolean, a select's picks. */
export type HappyAgentFormAnswerValue =
    | string
    | number
    | boolean
    | null
    | readonly string[]
    | { readonly selected: readonly string[]; readonly other: string | null };

export interface HappyAgentFormResponse {
    /** The submit element that answered, or the select that sends on pick. */
    readonly action: string;
    /** Every input's answer; a secret is never among them. */
    readonly values: ReadonlyMap<string, HappyAgentFormAnswerValue>;
    /** A person answered, its time ran out, or Happy settled it. */
    readonly by: "person" | "timeout" | "system";
    readonly answeredBy: { readonly userId: string; readonly name: string } | null;
    readonly answeredAt: number;
    readonly device: HappyAgentFormDevice | null;
}

export type HappyAgentFormTimeout = {
    readonly action: "deny" | "cancel" | "default";
};

/** Who may answer. */
export type HappyAgentFormAudience =
    | { readonly kind: "owner_input" }
    | { readonly kind: "users"; readonly userIds: readonly string[] }
    | { readonly kind: "permission"; readonly permission: string };

export interface HappyAgentForm {
    readonly id: HappyAgentFormId;
    /** The conversation it waits in: a chat is an agent's conversation. */
    readonly agentId: string;
    readonly toolCallId: string | null;
    readonly runId: string | null;
    readonly origin: HappyAgentFormOrigin;
    /** Set only by Happy's own code (`origin: "system"`); the one source of security styling. */
    readonly security: boolean;
    readonly kind: HappyAgentFormKind;
    readonly category: HappyAgentFormCategory;
    readonly severity: HappyAgentFormSeverity;
    readonly urgency: HappyAgentFormUrgency;
    /** A tool call or a run waits on the answer. */
    readonly blocking: boolean;
    /** Written by the server, shown as it is: "Security · Approval needed". */
    readonly topLabel: string;
    readonly title: string;
    readonly bodyMarkdown: string | null;
    /**
     * The compiled Gen UI render document: its inputs and `submit` buttons
     * (FORMS.md). Absent, the card draws `actions` itself (a join request).
     */
    readonly document: GenUiRenderDocument | null;
    readonly actions: readonly HappyAgentFormAction[];
    readonly createdAt: number;
    readonly expiresAt: number | null;
    readonly onTimeout: HappyAgentFormTimeout | null;
    readonly audience: HappyAgentFormAudience;
    /** Whether the member reading it may answer it. */
    readonly canAnswer: boolean;
    readonly status: HappyAgentFormStatus;
    readonly outcome: HappyAgentFormOutcome | null;
    readonly response: HappyAgentFormResponse | null;
    /** Why it was canceled or superseded. */
    readonly resolution: { readonly reason: string } | null;
    readonly route: "tool_result" | "agent_message" | "server_action";
    readonly serverAction: HappyAgentFormServerAction | null;
    readonly version: string;
}

/** What a chat row says about the forms waiting in it; the server writes it with every form event. */
export interface HappyAgentFormPendingSummary {
    readonly agentId: string;
    readonly count: number;
    readonly severity: HappyAgentFormSeverity;
    readonly urgent: boolean;
    readonly blocking: boolean;
    readonly security: boolean;
    /** The first form's label, in tray order. */
    readonly topLabel: string;
    readonly earliestExpiresAt: number | null;
    readonly formIds: readonly HappyAgentFormId[];
}

/** What the transcript keeps of a form, on the tool call that raised it. */
export interface HappyAgentFormRef {
    readonly formId: HappyAgentFormId;
    readonly kind: HappyAgentFormKind;
    readonly title: string;
    readonly status: HappyAgentFormStatus;
    /** "Approved by Steve", once a person answered. */
    readonly outcome: string | null;
}

/** Whether a form may be drawn as a security prompt. */
export function happyAgentFormSecure(form: {
    readonly origin: HappyAgentFormOrigin;
    readonly security: boolean;
}): boolean {
    return form.origin === "system" && form.security;
}

const SEVERITY_RANK: Record<HappyAgentFormSeverity, number> = { critical: 0, normal: 1, low: 2 };

/**
 * The server's tray order (`GET …/forms` and `summary.formIds` follow it):
 * security first, then critical before normal before low, blocking before
 * not, urgent before normal, the soonest to expire (none last), the oldest.
 * Applied again when events change the set.
 */
export function happyAgentFormCompare(left: HappyAgentForm, right: HappyAgentForm): number {
    return (
        Number(happyAgentFormSecure(right)) - Number(happyAgentFormSecure(left)) ||
        SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity] ||
        Number(right.blocking) - Number(left.blocking) ||
        Number(right.urgency === "urgent") - Number(left.urgency === "urgent") ||
        (left.expiresAt ?? Infinity) - (right.expiresAt ?? Infinity) ||
        left.createdAt - right.createdAt
    );
}

/** A chat's pending forms in tray order. */
export function happyAgentFormsPending(
    forms: Iterable<HappyAgentForm>,
    agentId: string,
): HappyAgentForm[] {
    return [...forms]
        .filter((form) => form.agentId === agentId && form.status === "pending")
        .sort(happyAgentFormCompare);
}

/* ---- Wire ------------------------------------------------------------------ */

type Wire = Readonly<Record<string, unknown>>;

const record = (value: unknown): Wire | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Wire)
        : undefined;
const text = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;
const time = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;
const oneOf = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
    values.find((entry) => entry === value);

const KINDS: readonly HappyAgentFormKind[] = [
    "question",
    "form",
    "permission",
    "join_computer",
    "handbook_apply",
    "secret",
    "plugin_setup",
    "purchase",
];
const STATUSES: readonly HappyAgentFormStatus[] = [
    "pending",
    "answered",
    "expired",
    "canceled",
    "superseded",
];
const SEVERITIES: readonly HappyAgentFormSeverity[] = ["critical", "normal", "low"];
const OUTCOMES: readonly HappyAgentFormOutcome[] = [
    "approved",
    "denied",
    "applied",
    "dismissed",
    "answered",
    "expired",
    "canceled",
    "superseded",
];
const PLATFORMS: readonly HappyAgentFormPlatform[] = ["desktop", "ios", "android", "web"];

function documentRead(value: unknown): GenUiRenderDocument | undefined {
    const document = record(value);
    return document &&
        document.genuiRender === 1 &&
        typeof document.root === "string" &&
        record(document.elements)
        ? (document as unknown as GenUiRenderDocument)
        : undefined;
}

function answerRead(value: unknown): HappyAgentFormAnswerValue | undefined {
    if (value === null || ["string", "number", "boolean"].includes(typeof value))
        return value as string | number | boolean | null;
    if (Array.isArray(value)) return value.filter((entry) => typeof entry === "string");
    const select = record(value);
    if (select && Array.isArray(select.selected))
        return {
            selected: select.selected.filter((entry): entry is string => typeof entry === "string"),
            other: text(select.other) ?? null,
        };
    return undefined;
}

function responseRead(value: unknown): HappyAgentFormResponse | null {
    const response = record(value);
    const action = text(response?.action);
    const answeredAt = time(response?.answeredAt);
    if (!response || action === undefined || answeredAt === undefined) return null;
    const values = new Map<string, HappyAgentFormAnswerValue>();
    for (const [name, answer] of Object.entries(record(response.values) ?? {})) {
        const read = answerRead(answer);
        if (read !== undefined) values.set(name, read);
    }
    const by = record(response.answeredBy);
    const device = record(response.device);
    return {
        action,
        values,
        by: oneOf(["person", "timeout", "system"], response.by) ?? "person",
        answeredBy:
            by && text(by.userId) !== undefined && text(by.name) !== undefined
                ? { userId: text(by.userId)!, name: text(by.name)! }
                : null,
        answeredAt,
        device:
            device && text(device.deviceId) !== undefined
                ? {
                      deviceId: text(device.deviceId)!,
                      platform: oneOf(PLATFORMS, device.platform) ?? "unknown",
                      appVersion: text(device.appVersion) ?? "",
                      name: text(device.name) ?? null,
                  }
                : null,
    };
}

function audienceRead(value: unknown): HappyAgentFormAudience {
    const audience = record(value);
    if (audience?.kind === "users" && Array.isArray(audience.userIds))
        return {
            kind: "users",
            userIds: audience.userIds.filter((id): id is string => typeof id === "string"),
        };
    if (audience?.kind === "permission" && typeof audience.permission === "string")
        return { kind: "permission", permission: audience.permission };
    return { kind: "owner_input" };
}

function serverActionRead(value: unknown): HappyAgentFormServerAction | null {
    const action = record(value);
    const type = text(action?.type);
    return type === undefined
        ? null
        : { type, computerName: text(record(action?.params)?.computerName) ?? null };
}

/** One `GenUIForm` as the server sends it, or undefined for one that is not that shape. */
export function happyAgentFormRead(value: unknown): HappyAgentForm | undefined {
    const form = record(value);
    const id = text(form?.id);
    const agentId = text(form?.agentId);
    const title = text(form?.title);
    const createdAt = time(form?.createdAt);
    const status = oneOf(STATUSES, form?.status);
    const document = form?.document === null ? null : documentRead(form?.document);
    if (
        !form ||
        id === undefined ||
        agentId === undefined ||
        title === undefined ||
        createdAt === undefined ||
        status === undefined ||
        document === undefined
    )
        return undefined;
    const origin = form.origin === "system" ? "system" : "agent";
    const timeout = record(form.onTimeout);
    const timeoutAction = oneOf(["deny", "cancel", "default"], timeout?.action);
    return {
        id: happyAgentFormId(id),
        agentId,
        toolCallId: text(form.toolCallId) ?? null,
        runId: text(form.runId) ?? null,
        origin,
        security: origin === "system" && form.security === true,
        kind: oneOf(KINDS, form.kind) ?? "other",
        category: oneOf(["security", "development", "general"], form.category) ?? "general",
        severity: oneOf(SEVERITIES, form.severity) ?? "normal",
        urgency: form.urgency === "urgent" ? "urgent" : "normal",
        blocking: form.blocking === true,
        topLabel: text(form.topLabel) ?? "",
        title,
        bodyMarkdown: text(form.bodyMarkdown) ?? null,
        document,
        actions: (Array.isArray(form.actions) ? form.actions : []).flatMap((entry: unknown) => {
            const action = record(entry);
            const actionId = text(action?.id);
            const label = text(action?.label);
            if (actionId === undefined || label === undefined) return [];
            return [
                {
                    id: actionId,
                    label,
                    style: oneOf(["primary", "destructive"], action?.style) ?? "secondary",
                },
            ];
        }),
        createdAt,
        expiresAt: time(form.expiresAt) ?? null,
        onTimeout: timeoutAction ? { action: timeoutAction } : null,
        audience: audienceRead(form.audience),
        canAnswer: form.canAnswer === true,
        status,
        outcome: oneOf(OUTCOMES, form.outcome) ?? null,
        response: responseRead(form.response),
        resolution: text(record(form.resolution)?.reason)
            ? { reason: text(record(form.resolution)?.reason)! }
            : null,
        route:
            oneOf(["tool_result", "agent_message", "server_action"], form.route) ?? "tool_result",
        serverAction: serverActionRead(form.serverAction),
        version: text(form.version) ?? "",
    };
}

/** One `PendingSummary`, or undefined for `null` or a malformed one. */
export function happyAgentFormPendingSummaryRead(
    value: unknown,
): HappyAgentFormPendingSummary | undefined {
    const summary = record(value);
    const agentId = text(summary?.agentId);
    if (!summary || agentId === undefined || typeof summary.count !== "number") return undefined;
    return {
        agentId,
        count: summary.count,
        severity: oneOf(SEVERITIES, summary.severity) ?? "normal",
        urgent: summary.urgent === true,
        blocking: summary.blocking === true,
        security: summary.security === true,
        topLabel: text(summary.topLabel) ?? "",
        earliestExpiresAt: time(summary.earliestExpiresAt) ?? null,
        formIds: (Array.isArray(summary.formIds) ? summary.formIds : [])
            .filter((formId): formId is string => typeof formId === "string")
            .map(happyAgentFormId),
    };
}

/** A tool call's `formRef`, or undefined when it has none. */
export function happyAgentFormRefRead(value: unknown): HappyAgentFormRef | undefined {
    const ref = record(value);
    const formId = text(ref?.formId);
    const title = text(ref?.title);
    const status = oneOf(STATUSES, ref?.status);
    if (!ref || formId === undefined || title === undefined || status === undefined)
        return undefined;
    return {
        formId: happyAgentFormId(formId),
        kind: oneOf(KINDS, ref.kind) ?? "other",
        title,
        status,
        outcome: text(ref.outcome) ?? null,
    };
}
