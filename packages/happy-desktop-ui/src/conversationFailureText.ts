import type {
    ConversationErrorAssistance,
    ConversationFailure,
    ConversationFailureResolution,
    ConversationPoolMemberFailure,
    ConversationRetrying,
} from "happy-desktop-state";
import { conversationErrorAssistanceText } from "./conversationErrorAssistanceText";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";
import { localMoment, type LocalTimeZone } from "./localTime";
import { t } from "happy-desktop-i18n";

/**
 * Everything a failure card says, written here from the failure's kind and
 * typed fields so it can be translated. The daemon's `message` is read only
 * for a kind this client does not know. The card and its exact row geometry
 * share these functions.
 */

/** One run of the card's message: prose, or a command the reader can copy. */
export type ConversationFailureSegment =
    | { readonly kind: "text"; readonly text: string }
    | { readonly kind: "code"; readonly text: string };

/**
 * The clock a card tells a reset time on: the viewer's own zone unless pinned.
 * `now` is the owner's surface clock; without it the time carries its date.
 */
export interface ConversationFailureClock {
    readonly now?: number;
    readonly zone?: LocalTimeZone;
}

/**
 * What a card whose team ran out of Happy credits offers its reader:
 *
 * - `loading`: whether they may pay is still being read; the buttons' room is
 *   held, so none of them moves once it is known.
 * - `add`: they may pay, and Add credit is the card's main action.
 * - `ask`: they may not, and are told whom to ask.
 * - `capped`: the team reached its monthly spending cap, which more credit
 *   does not lift. They may raise it, and that is the main action.
 * - `cappedAsk`: the same, for a reader who may not raise it.
 * - `added`: the server added credit since, and Retry is the main action.
 * - `available`: the team can spend its credit again, as once its cap was
 *   raised, and Retry is the main action.
 *
 * Absent where none of it is known: the card then offers what any does.
 */
export type ConversationFailureCredit =
    | "loading"
    | "add"
    | "ask"
    | "capped"
    | "cappedAsk"
    | "added"
    | "available";

/** Whether a failure is the team's prepaid Happy credits running out. */
export function conversationFailureCreditsSpent(failure: ConversationFailure): boolean {
    return failure.kind === "usage_limit" && failure.creditsSpent === true;
}

/** What a spent-credits card says while it may still be acted on, and Retry's part in it. */
function creditMessage(credit: ConversationFailureCredit | undefined, retry: boolean): string {
    const words = t().conversation.failure;
    switch (credit) {
        case "capped":
            return words.creditsCapped;
        case "cappedAsk":
            return words.creditsCappedAsk;
        case "added":
            return retry ? words.creditsAddedRetry : words.creditsAdded;
        case "available":
            return words.creditsAvailable;
        default:
            return words.creditsSpent;
    }
}

const text = (value: string): ConversationFailureSegment => ({ kind: "text", text: value });

/** Marks where a message's command goes, to be cut out as its own copyable run. */
const COMMAND_MARK = "\u0000";

/** A message holding a command, as prose around the command's own run. */
function withCommand(
    message: (command: string) => string,
    command: string,
    leading = "",
): readonly ConversationFailureSegment[] {
    const [before = "", after = ""] = message(COMMAND_MARK).split(COMMAND_MARK);
    return [
        text(`${leading}${before}`),
        { kind: "code", text: command },
        ...(after.length > 0 ? [text(after)] : []),
    ];
}

function resetTime(resetsAt: number, clock: ConversationFailureClock): string {
    return localMoment(resetsAt, clock.now, clock.zone);
}

/** One sentence for an account a pool set aside, after the sentence before it. */
function poolMemberMessage(
    member: ConversationPoolMemberFailure,
    clock: ConversationFailureClock,
): readonly ConversationFailureSegment[] {
    const name = member.provider.label;
    const words = t().conversation.failure.member;
    switch (member.reason) {
        case "signin_missing":
            return member.command === null
                ? [text(` ${words.signinMissing({ name })}`)]
                : withCommand(
                      (command) => words.signinMissingRun({ name, command }),
                      member.command,
                      " ",
                  );
        case "usage_limit":
            return [
                text(
                    ` ${
                        member.resetsAt === null
                            ? words.usageLimit({ name })
                            : words.usageLimitUntil({
                                  name,
                                  time: resetTime(member.resetsAt, clock),
                              })
                    }`,
                ),
            ];
        case "rate_limited":
            return [text(` ${words.rateLimited({ name })}`)];
        case "provider_unavailable":
            return [text(` ${words.overloaded({ name })}`)];
        case "network":
            return [text(` ${words.network({ name })}`)];
        case "other":
            return [text(` ${words.other({ name })}`)];
    }
}

/** The card's message line, without its action. */
export function conversationFailureMessage(
    failure: ConversationFailure,
    clock: ConversationFailureClock,
    options: {
        readonly credit?: ConversationFailureCredit;
        /** Whether the card offers Retry, for its words to name it. */
        readonly retry?: boolean;
    } = {},
): readonly ConversationFailureSegment[] {
    const words = t().conversation.failure;
    switch (failure.kind) {
        case "signin_missing": {
            const product = failure.product;
            return failure.command === null || product === null
                ? [text(words.couldNotAuthenticate({ provider: failure.provider.label }))]
                : withCommand(
                      (command) => words.notSignedInRun({ product, command }),
                      failure.command,
                  );
        }
        case "usage_limit":
            if (failure.creditsSpent)
                return [
                    text(
                        options.credit === "ask"
                            ? words.creditsSpentAsk
                            : failure.resolution === undefined
                              ? creditMessage(options.credit, options.retry === true)
                              : words.creditsSpent,
                    ),
                ];
            return [
                text(
                    failure.resetsAt === null
                        ? words.usageLimit({ vendor: failure.provider.vendorName })
                        : words.usageLimitUntil({
                              vendor: failure.provider.vendorName,
                              time: resetTime(failure.resetsAt, clock),
                          }),
                ),
            ];
        case "no_account_available":
            // A daemon that names the accounts it set aside says why for each,
            // so a signed-out one is not mistaken for a spent one.
            return failure.members === undefined || failure.members.length === 0
                ? [
                      text(
                          failure.resetsAt === null
                              ? words.poolOutOfUsage({ pool: failure.poolName })
                              : words.poolOutOfUsageUntil({
                                    pool: failure.poolName,
                                    time: resetTime(failure.resetsAt, clock),
                                }),
                      ),
                  ]
                : [
                      text(words.poolNoAccount({ pool: failure.poolName })),
                      ...failure.members.flatMap((member) => poolMemberMessage(member, clock)),
                  ];
        case "rate_limited":
            return [text(words.rateLimited({ vendor: failure.provider.vendorName }))];
        case "provider_unavailable":
            return [text(words.overloaded({ vendor: failure.provider.vendorName }))];
        case "network":
            return [text(words.network({ vendor: failure.provider.vendorName }))];
        case "context_too_long":
            return [text(words.contextTooLong({ model: failure.modelName ?? failure.modelId }))];
        case "provider_disabled":
            return [text(words.providerDisabled({ provider: failure.provider.label }))];
        case "internal":
            return [text(words.internal({ detail: failure.detail }))];
        // The server writes this sentence from what the endpoint answered.
        case "provider_error":
        case "unknown":
            return [text(failure.message)];
    }
}

/** One line of a failure's details. */
export interface ConversationFailureDetail {
    readonly label: string;
    readonly value: string;
}

/**
 * What a failure card's Details opens: the request a team's own endpoint
 * refused and what it answered. Absent when the failure carries no request.
 * Never a key: the server never sends one.
 */
export function conversationFailureDetails(
    failure: ConversationFailure,
): readonly ConversationFailureDetail[] | undefined {
    if (failure.kind !== "provider_error" || failure.request === undefined) return undefined;
    const words = t().conversation.failure;
    return [
        { label: words.endpointUrl, value: failure.request.url },
        { label: words.modelSent, value: failure.request.model },
        ...(failure.status === null
            ? []
            : [{ label: words.httpStatus, value: String(failure.status) }]),
        ...(failure.code === null ? [] : [{ label: words.errorCode, value: failure.code }]),
    ];
}

/** The details as the plain text Copy puts on the clipboard. */
export function conversationFailureDetailsText(
    details: readonly ConversationFailureDetail[],
): string {
    const words = t().conversation.failure;
    return details
        .map((detail) => words.detailLine({ label: detail.label, value: detail.value }))
        .join("\n");
}

/** The action on the message line: New chat once a reset has already failed, otherwise Retry. */
export function conversationFailureLineAction(failure: ConversationFailure): "retry" | "newChat" {
    return failure.kind === "context_too_long" ? "newChat" : "retry";
}

/** "account · model", as a switch target names itself. */
export function conversationFailureTargetLabel(target: {
    readonly providerLabel: string;
    readonly modelId: string;
    readonly modelName?: string;
}): string {
    return `${target.providerLabel} · ${target.modelName ?? target.modelId}`;
}

/** What the split button's main segment does, in full: its tooltip. */
export function conversationFailureSwitchLabel(target: ConversationSwitchTarget): string {
    return t().conversation.failure.switchAndContinue({
        target: conversationFailureTargetLabel(target),
    });
}

/** The split button's main segment as it reads on the message line: the account alone. */
export function conversationFailureSwitchShortLabel(target: ConversationSwitchTarget): string {
    return t().conversation.failure.switchTo({ target: target.providerLabel });
}

/**
 * The targets in list order, cut where their service changes, each part named
 * by its service as the model picker names it.
 */
export function conversationFailureTargetGroups(
    targets: readonly ConversationSwitchTarget[],
): readonly {
    readonly group: string;
    readonly label: string;
    readonly targets: readonly ConversationSwitchTarget[];
}[] {
    const groups: { group: string; label: string; targets: ConversationSwitchTarget[] }[] = [];
    for (const target of targets) {
        const last = groups.at(-1);
        if (last?.group === target.service) last.targets.push(target);
        else groups.push({ group: target.service, label: target.serviceLabel, targets: [target] });
    }
    return groups;
}

/** The stable identity of a target, for the picked one to be remembered by. */
export function conversationFailureTargetKey(
    target: Pick<ConversationSwitchTarget, "providerId" | "modelId">,
): string {
    return `${target.providerId}\u0000${target.modelId}`;
}

/** The muted line a card keeps once it has been acted on. */
export function conversationFailureResolutionText(
    resolution: ConversationFailureResolution,
): string {
    switch (resolution.action) {
        case "retried":
            return t().conversation.failure.retried;
        case "switched":
            return t().conversation.failure.switchedTo({
                target: conversationFailureTargetLabel(resolution),
            });
        case "handled":
            return t().conversation.failure.handled;
    }
}

/** What a failure card shows besides its message, shared with its exact row geometry. */
export interface ConversationFailureCardLayout {
    /** The message's own button, first after it. */
    readonly lineAction?: { readonly label: string };
    /** The switch split button's targets, when switching is offered. */
    readonly switchTargets?: readonly ConversationSwitchTarget[];
    /** Add credit, the main action when the team's Happy credits ran out and the reader may pay. */
    readonly addCredit?: { readonly label: string };
    /** Raise cap, the main action when the monthly spending cap stops the team and the reader may raise it. */
    readonly raiseCap?: { readonly label: string };
    /** The message's own button is the main action: the team can spend credit again. */
    readonly lineActionPrimary?: true;
    /** The buttons' room is held, unseen, until what the reader may do is known. */
    readonly held?: true;
    readonly assistance?: ReturnType<typeof conversationErrorAssistanceText>;
    /** The muted record of what was done, in place of the actions. */
    readonly resolution?: string;
}

/**
 * Which buttons a card carries. A resolved card records what was done and
 * offers nothing; one the conversation has moved past offers only Ask Chief of
 * Staff. Otherwise the switch is offered when the live catalog has another
 * account to move to, between the message's own action and Ask Chief of Staff,
 * and Add credit goes first when the team's Happy credits ran out, or Raise
 * cap when its spending cap is what stops it.
 */
export function conversationFailureCardLayout(
    failure: ConversationFailure,
    options: {
        readonly current: boolean;
        readonly actions: {
            readonly retry: boolean;
            readonly newChat: boolean;
            readonly switch: boolean;
        };
        readonly credit?: ConversationFailureCredit;
        /** Every account the failed turn could continue on, from the live catalog. */
        readonly targets?: readonly ConversationSwitchTarget[];
        readonly assistance?: ConversationErrorAssistance;
    },
): ConversationFailureCardLayout {
    if (failure.resolution !== undefined)
        return { resolution: conversationFailureResolutionText(failure.resolution) };
    const assistance = options.assistance
        ? conversationErrorAssistanceText(options.assistance)
        : undefined;
    if (!options.current) return assistance ? { assistance } : {};
    const switchTargets =
        options.actions.switch && options.targets !== undefined && options.targets.length > 0
            ? options.targets
            : undefined;
    const action = conversationFailureLineAction(failure);
    const lineAction = (action === "retry" ? options.actions.retry : options.actions.newChat)
        ? { label: t().conversation.failure[action] }
        : undefined;
    const credit = conversationFailureCreditsSpent(failure) ? options.credit : undefined;
    return {
        ...(credit === "add"
            ? { addCredit: { label: t().settingsAccess.payments.addCredit } }
            : {}),
        ...(credit === "capped" ? { raiseCap: { label: t().conversation.failure.raiseCap } } : {}),
        ...((credit === "added" || credit === "available") && lineAction
            ? { lineActionPrimary: true as const }
            : {}),
        ...(credit === "loading" ? { held: true as const } : {}),
        ...(lineAction ? { lineAction } : {}),
        ...(switchTargets ? { switchTargets } : {}),
        ...(assistance ? { assistance } : {}),
    };
}

/** The working line while the provider retries on its own, or after a context reset. */
export function conversationRetryingLabel(retrying: ConversationRetrying): string {
    const words = t().conversation.failure.retrying;
    const count = { attempt: retrying.attempt, max: retrying.maxAttempts };
    switch (retrying.kind) {
        case "context_too_long":
            return words.contextFull;
        case "provider_unavailable":
            return words.overloaded({ vendor: retrying.vendorName, ...count });
        case "rate_limited":
            return words.rateLimited({ vendor: retrying.vendorName, ...count });
        case "network":
            return words.network({ vendor: retrying.vendorName, ...count });
        default:
            return words.other({ vendor: retrying.vendorName, ...count });
    }
}
