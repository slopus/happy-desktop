import { useState, type CSSProperties, type ReactNode } from "react";
import { ConfirmPopover } from "./ConfirmPopover";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import useThisComputerPicture from "./assets/onboarding/use-this-computer.webp?inline";
import {
    CloudOnboardingComputerBody,
    cloudOnboardingComputerCopy,
    type CloudOnboardingComputerBodyProps,
} from "./CloudOnboardingComputer";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "./CloudOnboardingProviderDialog";
import { ChatGptDeviceSetup, chatGptDeviceSetupShown } from "./ChatGptDeviceSetup";
import { CopyButton } from "./CopyButton";
import {
    CloudOnboardingToolsBody,
    type CloudOnboardingToolsBodyProps,
} from "./CloudOnboardingTools";
import { ScrollArea } from "./Scrollbar";
import { Spinner } from "./Spinner";
import { OnboardingHelp } from "./OnboardingHelp";
import {
    ProfileSetupFields,
    ProfileSetupPhoto,
    type ProfileSetupFormProps,
} from "./ProfileSetupScreen";
import { SegmentedProgress } from "./SegmentedProgress";
import {
    CloudOnboardingDiscoverControl,
    CloudOnboardingProviderRows,
    type CloudOnboardingDiscover,
    type CloudOnboardingProviderRow,
} from "./CloudOnboardingProviderRows";
import {
    SetupPage,
    type SetupPageAction,
    type SetupPageCornerAction,
    type SetupPageSecondaryAction,
} from "./SetupPage";
import { TextField } from "./TextField";
import { Button } from "./Button";
import type { ThemeMode } from "./ThemeScope";
import { Icon } from "./Icon";
import { LottieScene } from "./LottieScene";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { PairingCode, PairingCodePlaceholder, PairingResult } from "./MobilePairingParts";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** One step in the bar across the top, in the server's order. */
export interface CloudOnboardingStep {
    readonly id: string;
    readonly label: string;
    /**
     * Finished or skipped, wherever the reader stands. The bar draws what is
     * finished and where the reader is as two separate things, so someone who
     * resumes at a required step sees the steps after it they already finished.
     */
    readonly done: boolean;
    /**
     * The bar's segment this step shares with others, such as creating the
     * server and the creator's profile. Every step naming the same group is one
     * segment, at its first step's place, filling by the share of its steps
     * done. A group the server asks only one step of draws as that step.
     */
    readonly group?: CloudOnboardingStepGroup;
    /**
     * Not on the bar, as the phone step is: a last screen after it. While it
     * is the step on screen there is no bar.
     */
    readonly barHidden?: true;
}

/** One segment of the bar standing for several steps. */
export interface CloudOnboardingStepGroup {
    readonly id: string;
    readonly label: string;
}

/** An invite sent from the teammates gate. The caller lists them newest first. */
export interface CloudOnboardingInvite {
    readonly id: string;
    readonly email: string;
    readonly delivery: "sending" | "sent" | "failed";
}

/** One thing the offered credit can be spent on. */
export interface CloudOnboardingPerk {
    readonly emoji: string;
    readonly title: string;
    readonly detail: string;
}

/** Credit offered for putting a card on file, as the server words it. */
export interface CloudOnboardingPromotion {
    /** The page's title, such as "$10 to try everything". */
    readonly headline: string;
    /** The amount, formatted, such as "$10". */
    readonly credit: string;
    readonly expiresInDays: number;
    /** What the credit buys, up to eight; none leaves the list out. */
    readonly perks: readonly CloudOnboardingPerk[];
}

/** A top-up amount offered on the payment gate. */
export interface CloudOnboardingAmount {
    readonly id: string;
    readonly label: string;
}

export type CloudOnboardingView =
    | ({ readonly kind: "profile" } & ProfileSetupFormProps)
    | {
          readonly kind: "inference";
          /** One row per provider, plans first. */
          readonly rows: readonly CloudOnboardingProviderRow[];
          readonly error?: string;
          /**
           * Above the action: asks for a look at this computer, then imports
           * all it found. What it found is in the rows, under its provider.
           */
          readonly discover?: CloudOnboardingDiscover;
          readonly dialog?: CloudOnboardingProviderDialogProps;
      }
    | ({
          /** GitHub in the Code box, then every other tool by the job it does. */
          readonly kind: "plugins";
      } & CloudOnboardingToolsBodyProps)
    | ({
          readonly kind: "computer";
          /** The step is required: the line under the title says the server asks for it. */
          readonly required: boolean;
          /** The team already has a shared computer the reader's agents may use. */
          readonly shared: boolean;
      } & Omit<CloudOnboardingComputerBodyProps, "serverName">)
    | {
          readonly kind: "teammates";
          readonly email: string;
          readonly busy: boolean;
          readonly invites: readonly CloudOnboardingInvite[];
          /** The link invite, once one is made. The server keeps none, so it shows this once. */
          readonly link?: string;
          /** A link was asked for and has not come back yet. */
          readonly linkBusy?: boolean;
          readonly error?: string;
          onEmailChange(value: string): void;
          onInvite(): void;
          /** Makes a link anyone holding it can join with, instead of an email. */
          onLinkCreate?(): void;
      }
    | {
          readonly kind: "mobileApp";
          readonly appStoreUrl: string | null;
          readonly playStoreUrl: string | null;
          /** The phone signed in to this server; the gate is done. */
          readonly registered: boolean;
          /**
           * Signing a phone in from here, one code in the stores' place.
           * Absent where this computer cannot: the stores' codes stand.
           */
          readonly phone?: CloudOnboardingPhoneSignIn;
      }
    | {
          readonly kind: "payment";
          /** `method` puts a card or Link on file; `credit` tops the balance up. */
          readonly ask: "method" | "credit";
          /** What is on file, such as "Visa •••• 4242", or `null` for nothing. */
          readonly method: string | null;
          /** The balance, formatted, once it is known. */
          readonly balance: string | null;
          /** What having it on file does for the team, one short line. */
          readonly detail: string;
          /**
           * Credit the server grants for adding a card. With it, the `method`
           * page sells what the credit buys instead of `detail`.
           */
          readonly promotion?: CloudOnboardingPromotion;
          readonly testMode: boolean;
          readonly amounts?: readonly CloudOnboardingAmount[];
          readonly amount?: string;
          onAmountSelect?(id: string): void;
          /** Stripe's page is open in the browser; the page waits on it. */
          readonly waiting: boolean;
          readonly error?: string;
      }
    | {
          readonly kind: "notice";
          /**
           * `waitForAdmin`: only someone else can complete this step. `update`:
           * this Happy is too old to show it. `unavailable`: the server cannot
           * check it yet.
           */
          readonly reason: "waitForAdmin" | "update" | "unavailable";
          /** The step, as the bar names it. */
          readonly step: string;
          /** For `waitForAdmin`: the owners who can finish it, by name. */
          readonly owners?: readonly string[];
      };

/**
 * Signing a phone in to the server from the phone step: a code the phone
 * scans, then the four emoji both screens show and this computer's answer.
 */
export type CloudOnboardingPhoneSignIn =
    | { readonly kind: "making" }
    | {
          readonly kind: "code";
          readonly link: string;
          readonly expiresAt: number;
          readonly now: number;
      }
    | {
          readonly kind: "claimed";
          readonly emoji: readonly string[];
          /** Emoji match was pressed and is on its way. */
          readonly approving?: boolean;
          /** Why the last Emoji match did not go through. */
          readonly problem?: string;
          onMatch(): void;
          onMismatch(): void;
      }
    /** Approved here; the phone is finishing. */
    | { readonly kind: "approved" }
    | { readonly kind: "redeemed" }
    | {
          readonly kind: "ended";
          readonly reason: "expired" | "cancelled" | "mismatch";
          onRetry(): void;
      }
    | { readonly kind: "failed"; readonly message: string; onRetry(): void };

export interface CloudOnboardingScreenProps {
    readonly appearance: ThemeMode;
    /** The server, as its rail tile names it. */
    readonly serverLabel?: string;
    readonly steps: readonly CloudOnboardingStep[];
    readonly currentStep: string;
    readonly view: CloudOnboardingView;
    /** The one thing the page asks for. */
    readonly action?: SetupPageAction;
    /**
     * Skipping an optional step. Every optional step offers it in the same
     * words in the same place; a required step has none.
     */
    readonly skip?: Omit<SetupPageSecondaryAction, "label">;
    /** Why the action is not available yet, said quietly under it when there is no skip. */
    readonly footnote?: string;
    /** Another way through the step, in skip's place, such as "Set up manually". */
    readonly alternative?: SetupPageSecondaryAction;
    /** A message shown throughout the final handoff, independent of the gate's action. */
    readonly completionStatus?: string;
    /**
     * Closes setup to finish later and keeps the reader on this server; what
     * is done stays done. No step goes back to an earlier one.
     */
    readonly exit?: Omit<SetupPageCornerAction, "label">;
    onExternalOpen?(url: string): void;
}

/** A short sentence-case mark beside a row's title. */
function Tag(props: { readonly label: string; readonly tone?: "attention" }) {
    return (
        <span className="happy-cloud-onboarding__tag" data-tone={props.tone}>
            {props.label}
        </span>
    );
}

/** Invite lists that have opened, so a row can tell arriving later from arriving with them. */
const inviteListsOpened = new WeakSet<Element>();

/**
 * The list rests on its newest invite. It opens there. React attaches a row's
 * ref before its list's, so the rows a list opens with find it unopened and
 * leave it alone.
 */
function inviteListRef(node: HTMLDivElement | null): void {
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "instant" });
    inviteListsOpened.add(node);
}

/** A row sent while the list is open brings the list to it, one row's glide. */
function inviteRowRef(node: HTMLDivElement | null): void {
    const list = node?.parentElement;
    if (list && inviteListsOpened.has(list)) list.scrollTo({ top: list.scrollHeight });
}

/**
 * The reserved two lines under a form where a refusal is said. The box is the
 * same whether it is empty, holds one line, or holds a message too long for
 * two: that one scrolls inside it, so no refusal moves what is under it.
 */
function Hint(props: {
    readonly text: string | undefined;
    /** `list`: between the invite link and the invites, read with both. */
    readonly place?: "list";
}) {
    return (
        <div className="happy-cloud-onboarding__hint" data-place={props.place}>
            <p
                className="happy-cloud-onboarding__hint-text"
                data-happy-desktop-ui="cloud-onboarding-hint"
                data-tone={props.text ? "attention" : undefined}
                role="status"
            >
                {props.text}
            </p>
        </div>
    );
}

/** Said on the steps that name the server and the reader: nothing chosen there is final. */
export const CLOUD_ONBOARDING_CHANGE_LATER = "You can always change this later.";

/** The picture a step that asks for one draws above its title: a server's or a person's. */
export const CLOUD_ONBOARDING_PICTURE_SIDE = 96;
/** The card offer's mirror ball. */
const CLOUD_ONBOARDING_OFFER_ART_SIDE = 112;

/** The phone is signed in, in the stores' place. */
function PhoneSignedIn() {
    return (
        <span className="happy-cloud-onboarding__done" data-size="large">
            <Icon name="check" size={18} />
            Signed in on your phone
        </span>
    );
}

/** Why a code is no longer any use, with a new one a press away. */
const PHONE_ENDED = {
    expired: { title: "This code expired", detail: "Nobody used it in time." },
    cancelled: { title: "Signing in was cancelled", detail: "The phone stopped it." },
    mismatch: {
        title: "Nothing was signed in",
        detail: "The emoji didn't match, so that phone gets no access.",
    },
} as const;

/**
 * The phone step while a phone signs in from here: one code, then the
 * server and the phone side by side over the four emoji, and two answers
 * that weigh the same. Nothing is focused or preferred: the person decides.
 */
function phonePage(
    phone: CloudOnboardingPhoneSignIn,
    server: string,
): { readonly title: string; readonly copy: ReactNode; readonly body: ReactNode } {
    const frame = (body: ReactNode) => (
        <div
            className="happy-cloud-onboarding__phone"
            data-happy-desktop-ui="cloud-onboarding-phone"
            data-state={phone.kind}
        >
            {body}
        </div>
    );
    switch (phone.kind) {
        case "making":
        case "code":
            return {
                title: "Get Happy on your phone",
                copy: `Scan with your phone's camera to sign in to ${server}. No password needed.`,
                body: frame(
                    phone.kind === "making" ? (
                        <PairingCodePlaceholder size={PHONE_CODE_SIZE} />
                    ) : (
                        <PairingCode
                            data={phone.link}
                            expiresAt={phone.expiresAt}
                            label="Sign-in code for your phone"
                            mark="happy"
                            now={phone.now}
                            size={PHONE_CODE_SIZE}
                            testId="cloud-onboarding-phone-code"
                        />
                    ),
                ),
            };
        case "claimed":
            return {
                title: "Do the emoji match?",
                copy: "Check all four on your own phone, in the same order. If they don't match, someone else scanned the code.",
                body: frame(
                    <>
                        <span className="happy-cloud-onboarding__phone-devices">
                            <span className="happy-cloud-onboarding__phone-device">
                                <Ionicon name="server-outline" size={16} />
                                {server}
                            </span>
                            <Ionicon name="arrow-forward" size={14} />
                            <span className="happy-cloud-onboarding__phone-device">
                                <Ionicon name="phone-portrait-outline" size={16} />
                                Phone
                            </span>
                        </span>
                        <MobileDirectEmoji emoji={phone.emoji} size={64} />
                        <span
                            aria-label="Do the emoji match your phone?"
                            className="happy-cloud-onboarding__phone-answers"
                            role="group"
                        >
                            <Button
                                className="happy-cloud-onboarding__phone-answer"
                                data-testid="cloud-onboarding-phone-mismatch"
                                disabled={phone.approving}
                                onClick={phone.onMismatch}
                                size="medium"
                                variant="secondary"
                            >
                                Don&apos;t match
                            </Button>
                            <Button
                                className="happy-cloud-onboarding__phone-answer"
                                data-testid="cloud-onboarding-phone-match"
                                disabled={phone.approving}
                                loading={phone.approving}
                                onClick={phone.onMatch}
                                size="medium"
                                variant="secondary"
                            >
                                Emoji match
                            </Button>
                        </span>
                        {phone.problem ? (
                            <span
                                className="happy-cloud-onboarding__row-detail"
                                data-tone="problem"
                                role="status"
                            >
                                {phone.problem}
                            </span>
                        ) : null}
                    </>,
                ),
            };
        case "approved":
            return {
                title: "Finishing on your phone",
                copy: `Your phone is signing in to ${server}.`,
                body: frame(
                    <span className="happy-cloud-onboarding__row-detail" role="status">
                        <Spinner size={14} />
                        Waiting for your phone…
                    </span>,
                ),
            };
        case "redeemed":
            return {
                title: "Your phone is connected",
                copy: "Notifications and your team's chats will follow you.",
                body: frame(<PhoneSignedIn />),
            };
        case "ended":
        case "failed": {
            const ended =
                phone.kind === "ended"
                    ? PHONE_ENDED[phone.reason]
                    : { title: "Signing in didn't work", detail: phone.message };
            return {
                title: "Get Happy on your phone",
                copy: `Scan with your phone's camera to sign in to ${server}. No password needed.`,
                body: frame(
                    <PairingResult
                        detail={ended.detail}
                        icon={phone.kind === "failed" ? "close-circle" : "time-outline"}
                        title={ended.title}
                        tone={phone.kind === "failed" ? "danger" : "neutral"}
                    >
                        <Button
                            data-testid="cloud-onboarding-phone-retry"
                            onClick={phone.onRetry}
                            size="small"
                            variant="secondary"
                        >
                            Show a new code
                        </Button>
                    </PairingResult>,
                ),
            };
        }
    }
}

/** The phone code's edge; the stores' codes are 176. */
const PHONE_CODE_SIZE = 200;

function page(
    view: CloudOnboardingView,
    serverLabel: string | undefined,
    onConfirm: (id: string) => void,
    onExternalOpen?: (url: string) => void,
): {
    readonly title: string;
    readonly copy: ReactNode;
    readonly body: ReactNode;
    /** The picture the step asks for, above its title. */
    readonly art?: ReactNode;
    /** The step sells something: its page stacks around the picture, words and body. */
    readonly stack?: true;
} {
    const server = serverLabel ?? "your server";
    switch (view.kind) {
        case "profile":
            return {
                title: "Create your profile",
                // One paragraph, as on Create your server: who sees it, then
                // that it can change.
                copy: (
                    <>
                        How your team sees you on{" "}
                        <strong className="happy-cloud-onboarding__copy-strong">{server}</strong>.{" "}
                        {CLOUD_ONBOARDING_CHANGE_LATER}
                    </>
                ),
                art: <ProfileSetupPhoto {...view} side={CLOUD_ONBOARDING_PICTURE_SIDE} />,
                body: <ProfileSetupFields {...view} />,
            };
        case "inference":
            return {
                title: "Connect your AI",
                copy: "Use a plan you already pay for, or an API key.",
                body: (
                    <>
                        <CloudOnboardingProviderRows rows={view.rows} onConfirm={onConfirm} />
                        {view.error ? <Hint text={view.error} /> : null}
                    </>
                ),
            };
        case "plugins":
            return {
                title: "Connect your tools",
                copy:
                    view.github || view.loading
                        ? "Start with GitHub, so agents can work in your team's code."
                        : "Plugins let agents work in the tools your team already uses.",
                body: <CloudOnboardingToolsBody {...view} />,
            };
        case "computer": {
            const { kind: _kind, required, shared, ...body } = view;
            return {
                ...cloudOnboardingComputerCopy({
                    reader: view.reader,
                    serverName: server,
                    required,
                    shared,
                    setup: view.setup ?? "command",
                    hostOs: view.hostOs,
                }),
                // Asking to use this computer: this computer joined to the cloud, over the title.
                ...(view.setup === "app"
                    ? {
                          art: (
                              <img
                                  alt=""
                                  className="happy-cloud-onboarding__computer-art"
                                  draggable={false}
                                  src={useThisComputerPicture}
                              />
                          ),
                      }
                    : {}),
                body: <CloudOnboardingComputerBody {...body} serverName={server} />,
            };
        }
        case "teammates":
            return {
                title: "Invite your team",
                copy: `Everyone you invite joins ${server} as a member.`,
                body: (
                    <div
                        className="happy-cloud-onboarding__invite"
                        data-happy-desktop-ui="cloud-onboarding-teammates"
                    >
                        <div className="happy-cloud-onboarding__invite-row">
                            <TextField
                                aria-label="Email"
                                autoFocus
                                className="happy-cloud-onboarding__email"
                                disabled={view.busy}
                                fullWidth
                                onSubmit={view.onInvite}
                                onValueChange={view.onEmailChange}
                                placeholder="name@company.com"
                                size="large"
                                type="email"
                                value={view.email}
                            />
                            <Button
                                disabled={view.email.trim() === "" || view.linkBusy}
                                loading={view.busy}
                                onClick={view.onInvite}
                                size="large"
                                variant="secondary"
                                width={96}
                            >
                                Invite
                            </Button>
                        </div>
                        {/* One row from the first frame: asking for the link
                            turns its button busy, and the link then stands in
                            the words and the box that were already there. */}
                        {view.link || view.onLinkCreate ? (
                            <div
                                className="happy-cloud-onboarding__row"
                                data-happy-desktop-ui="cloud-onboarding-invite-link"
                            >
                                <span className="happy-cloud-onboarding__row-text">
                                    <span className="happy-cloud-onboarding__row-title">
                                        <Icon name="link" size={14} />
                                        Invite link
                                    </span>
                                    {view.link ? (
                                        <span
                                            className="happy-cloud-onboarding__link-text"
                                            key="link"
                                        >
                                            {view.link}
                                        </span>
                                    ) : (
                                        <span className="happy-cloud-onboarding__row-detail">
                                            Anyone with the link can join.
                                        </span>
                                    )}
                                </span>
                                <span className="happy-cloud-onboarding__row-action">
                                    {view.link ? (
                                        <CopyButton
                                            caption="Copy"
                                            label="Copy invite link"
                                            text={view.link}
                                        />
                                    ) : (
                                        <Button
                                            disabled={view.busy}
                                            loading={view.linkBusy}
                                            onClick={view.onLinkCreate}
                                            size="small"
                                            variant="secondary"
                                            width={96}
                                        >
                                            Create link
                                        </Button>
                                    )}
                                </span>
                            </div>
                        ) : null}
                        {/* Under the link rather than the field, so the link
                            stands right under the form; the line is kept whether
                            or not it says anything, so a refusal moves nothing. */}
                        <Hint place="list" text={view.error} />
                        {/* Oldest first: a new invite lands in the free room
                            under the others instead of pushing them down. The
                            list scrolls inside that room and fades at its
                            edges, so the form above it never leaves. */}
                        {view.invites.length > 0 ? (
                            <div className="happy-cloud-onboarding__rows-room">
                                <ScrollArea
                                    className="happy-cloud-onboarding__rows-area"
                                    data-scrollbar-always=""
                                    viewportClassName="happy-cloud-onboarding__rows"
                                    viewportRef={inviteListRef}
                                >
                                    {[...view.invites].reverse().map((invite) => (
                                        <div
                                            className="happy-cloud-onboarding__row"
                                            data-happy-desktop-ui="cloud-onboarding-invite"
                                            data-size="compact"
                                            key={invite.id}
                                            ref={inviteRowRef}
                                        >
                                            <span className="happy-cloud-onboarding__row-text">
                                                <span className="happy-cloud-onboarding__row-title">
                                                    {invite.email}
                                                </span>
                                            </span>
                                            <span
                                                className="happy-cloud-onboarding__done"
                                                data-tone={
                                                    invite.delivery === "failed"
                                                        ? "attention"
                                                        : undefined
                                                }
                                            >
                                                {invite.delivery === "sending" ? (
                                                    <Spinner size={14} />
                                                ) : invite.delivery === "sent" ? (
                                                    <Icon name="check" size={14} />
                                                ) : (
                                                    <Icon name="alert" size={14} />
                                                )}
                                                {invite.delivery === "sending"
                                                    ? "Sending"
                                                    : invite.delivery === "sent"
                                                      ? "Invited"
                                                      : "Not sent"}
                                            </span>
                                        </div>
                                    ))}
                                </ScrollArea>
                            </div>
                        ) : null}
                    </div>
                ),
            };
        case "mobileApp": {
            const phone = view.registered ? undefined : view.phone;
            if (phone) return phonePage(phone, server);
            if (view.registered)
                return {
                    title: "Your phone is connected",
                    copy: "Notifications and your team's chats will follow you.",
                    body: (
                        <div
                            className="happy-cloud-onboarding__stores"
                            data-happy-desktop-ui="cloud-onboarding-mobile"
                        >
                            <PhoneSignedIn />
                        </div>
                    ),
                };
            // No code can sign a phone in from here: how to do it on the
            // phone itself, with where to get the app. No store's code is
            // drawn, so nothing here reads as a sign-in code.
            const stores = [
                view.appStoreUrl ? { label: "App Store", url: view.appStoreUrl } : undefined,
                view.playStoreUrl ? { label: "Google Play", url: view.playStoreUrl } : undefined,
            ].flatMap((store) => (store ? [store] : []));
            return {
                title: "Get Happy on your phone",
                copy: `Sign in on your phone with the same Happy Cloud account to use ${server} there.`,
                body: (
                    <div
                        className="happy-cloud-onboarding__phone"
                        data-happy-desktop-ui="cloud-onboarding-mobile"
                        data-state="manual"
                    >
                        <ol className="happy-cloud-onboarding__phone-steps">
                            <li>Install Happy on your phone.</li>
                            <li>Sign in to Happy Cloud with the account you use here.</li>
                            <li>Open {server}.</li>
                        </ol>
                        {stores.length > 0 && onExternalOpen ? (
                            <span className="happy-cloud-onboarding__phone-answers">
                                {stores.map((store) => (
                                    <Button
                                        key={store.label}
                                        onClick={() => onExternalOpen(store.url)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {store.label}
                                    </Button>
                                ))}
                            </span>
                        ) : null}
                    </div>
                ),
            };
        }
        case "payment":
            if (view.ask === "method" && view.promotion) return cardOffer(view, view.promotion);
            return {
                title: view.ask === "method" ? "Add a payment method" : "Add credit",
                copy:
                    view.ask === "method"
                        ? "Optional: with a card or Link on file, adding credit takes one step. Stripe keeps the details."
                        : `Agents on ${server} spend from the team's credit.`,
                body: (
                    <div
                        className="happy-cloud-onboarding__payment"
                        data-happy-desktop-ui="cloud-onboarding-payment"
                    >
                        <div className="happy-cloud-onboarding__note">
                            <span className="happy-cloud-onboarding__note-title">
                                <Icon name="lock" size={14} />
                                {view.ask === "method" ? "Payment method" : "Balance"}
                                {view.testMode ? <Tag label="Test mode" tone="attention" /> : null}
                            </span>
                            <span className="happy-cloud-onboarding__figure">
                                {view.ask === "method"
                                    ? (view.method ?? "Nothing on file yet")
                                    : (view.balance ?? "…")}
                            </span>
                            <p className="happy-cloud-onboarding__note-text">{view.detail}</p>
                        </div>
                        {view.ask === "credit" && view.amounts && view.onAmountSelect ? (
                            <div
                                aria-label="Amount"
                                className="happy-cloud-onboarding__amounts"
                                role="radiogroup"
                            >
                                {view.amounts.map((amount) => (
                                    <Button
                                        aria-checked={amount.id === view.amount}
                                        key={amount.id}
                                        onClick={() => view.onAmountSelect?.(amount.id)}
                                        role="radio"
                                        size="large"
                                        variant={
                                            amount.id === view.amount ? "primary" : "secondary"
                                        }
                                    >
                                        {amount.label}
                                    </Button>
                                ))}
                            </div>
                        ) : null}
                        <Hint
                            text={
                                view.error ??
                                (view.waiting
                                    ? "Finish in your browser. This page moves on by itself."
                                    : undefined)
                            }
                        />
                    </div>
                ),
            };
        case "notice":
            return NOTICES[view.reason](view.step, view.owners ?? []);
    }
}

/**
 * The card step selling the credit a card earns: the mirror ball over the
 * server's headline, the reward, and what the credit buys.
 */
function cardOffer(
    view: Extract<CloudOnboardingView, { readonly kind: "payment" }>,
    promotion: CloudOnboardingPromotion,
): ReturnType<typeof page> {
    return {
        title: promotion.headline,
        copy: `${promotion.credit} of credit, valid for ${String(promotion.expiresInDays)} days. You won’t be charged now.`,
        art: (
            <LottieScene
                name="mirror-ball"
                replayLabel={`Play the ${promotion.headline} animation again`}
                size={CLOUD_ONBOARDING_OFFER_ART_SIDE}
            />
        ),
        stack: true,
        body: (
            <div
                className="happy-cloud-onboarding__offer"
                data-happy-desktop-ui="cloud-onboarding-offer"
            >
                {promotion.perks.length > 0 ? (
                    <ul aria-label="What the credit buys" className="happy-cloud-onboarding__perks">
                        {promotion.perks.map((perk) => (
                            <li className="happy-cloud-onboarding__perk" key={perk.title}>
                                <span
                                    aria-hidden="true"
                                    className="happy-cloud-onboarding__perk-emoji"
                                >
                                    {perk.emoji}
                                </span>
                                <span className="happy-cloud-onboarding__perk-words">
                                    <span className="happy-cloud-onboarding__perk-title">
                                        {perk.title}
                                    </span>
                                    <span className="happy-cloud-onboarding__perk-detail">
                                        {perk.detail}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : null}
                <span className="happy-cloud-onboarding__offer-method">
                    <Icon name="lock" size={14} />
                    {view.method ?? "Stripe keeps the card details."}
                    {view.testMode ? <Tag label="Test mode" tone="attention" /> : null}
                </span>
                <Hint
                    text={
                        view.error ??
                        (view.waiting
                            ? "Finish in your browser. This page moves on by itself."
                            : undefined)
                    }
                />
            </div>
        ),
    };
}

/** "Olga", "Olga or Sam", "Olga, Sam or Ana": who the reader is waiting on. */
function ownersText(owners: readonly string[]): string {
    if (owners.length === 0) return "An owner of this server";
    if (owners.length === 1) return owners[0]!;
    return `${owners.slice(0, -1).join(", ")} or ${owners[owners.length - 1]}`;
}

const NOTICES: Readonly<
    Record<
        Extract<CloudOnboardingView, { readonly kind: "notice" }>["reason"],
        (
            step: string,
            owners: readonly string[],
        ) => {
            readonly title: string;
            readonly copy: string;
            readonly body: ReactNode;
        }
    >
> = {
    waitForAdmin: (step, owners) => ({
        title: "Waiting for your admin",
        copy: `${ownersText(owners)} needs to finish "${step}" before you can start.`,
        body: (
            <NoticeMark
                icon="clock"
                next={`Let ${owners.length === 1 ? "them" : "an owner"} know you're here. This page moves on by itself once it's done.`}
            />
        ),
    }),
    update: () => ({
        title: "Update Happy to continue",
        copy: "This server asks for a step this version of Happy can't show.",
        body: (
            <NoticeMark
                icon="arrow-down"
                next="Install the latest Happy, then sign in again. You'll pick up right here."
            />
        ),
    }),
    unavailable: (step) => ({
        title: "Almost ready",
        copy: `This server can't check "${step}" yet.`,
        body: (
            <NoticeMark
                icon="clock"
                next="There's nothing to do here. This page moves on by itself as soon as it can."
            />
        ),
    }),
};

/** The notice's picture, and what happens next in one quiet line under it. */
function NoticeMark(props: {
    readonly icon: "clock" | "arrow-down" | "check";
    readonly next: string;
}) {
    return (
        <div className="happy-cloud-onboarding__notice-body">
            <span className="happy-cloud-onboarding__notice" aria-hidden>
                <Icon name={props.icon} size={32} />
            </span>
            <p className="happy-cloud-onboarding__next">{props.next}</p>
        </div>
    );
}

/**
 * The bar across the top of setup: one segment per step, or per group of
 * steps, the one the reader is on in the strongest ink. A step on its own
 * fills its whole segment while it is on screen: the person sets the pace, so
 * there is no share of it to draw. A group fills by the share of its steps
 * done, so creating the server fills half of the segment it shares with the
 * profile. A step left off the bar has no bar while it is on screen, and
 * there is none for a single segment.
 */
export function cloudOnboardingStepsBar(
    steps: readonly CloudOnboardingStep[],
    currentStep: string,
    fraction?: number,
): ReactNode {
    if (steps.find((step) => step.id === currentStep)?.barHidden) return undefined;
    const segments: {
        readonly id: string;
        readonly label: string;
        readonly parts: CloudOnboardingStep[];
    }[] = [];
    for (const step of steps) {
        if (step.barHidden) continue;
        const group = step.group;
        const joined = group ? segments.find((segment) => segment.id === group.id) : undefined;
        if (joined) joined.parts.push(step);
        else
            segments.push({
                id: group?.id ?? step.id,
                label: group?.label ?? step.label,
                parts: [step],
            });
    }
    if (segments.length <= 1) return undefined;
    return (
        <SegmentedProgress
            label="Setup"
            mode="steps"
            segments={segments.map((segment) => {
                const only = segment.parts.length === 1 ? segment.parts[0] : undefined;
                const label = only ? only.label : segment.label;
                const done = segment.parts.filter((part) => part.done).length;
                if (segment.parts.some((part) => part.id === currentStep))
                    return {
                        id: segment.id,
                        label,
                        state: "running" as const,
                        fraction:
                            fraction !== undefined &&
                            segment.parts.some((part) => part.id === currentStep && !part.done)
                                ? (done + fraction) / segment.parts.length
                                : only
                                  ? 1
                                  : done / segment.parts.length,
                    };
                return {
                    id: segment.id,
                    label,
                    state: done === segment.parts.length ? ("done" as const) : ("pending" as const),
                };
            })}
            // The sky follows the appearance, and so does the ink on it.
            tone="default"
        />
    );
}

/**
 * C-345 CloudOnboardingScreen — a Happy Cloud server's onboarding, one gate per
 * page, in the order the server lists them.
 *
 * Every gate is drawn by this one `SetupPage` so the backdrop and the step bar
 * stay mounted while only the words and the body change. Which gate shows,
 * and whether it can be skipped, is the caller's: the server decides, and
 * this component only draws what it decided.
 */
export function CloudOnboardingScreen(props: CloudOnboardingScreenProps) {
    const [removing, setRemoving] = useState<string>();
    // A failed import is told once in a dialog; importing it again may tell it again.
    const [told, setTold] = useState<ReadonlySet<string>>(new Set());
    const untell = (id: string) =>
        setTold((before) => new Set([...before].filter((key) => !key.startsWith(`${id}\n`))));
    const view: CloudOnboardingView =
        props.view.kind === "inference"
            ? {
                  ...props.view,
                  // Importing again may tell the same failure again.
                  ...((discover) =>
                      discover?.kind === "found"
                          ? {
                                discover: {
                                    ...discover,
                                    onImportAll: () => {
                                        setTold(new Set());
                                        discover.onImportAll();
                                    },
                                },
                            }
                          : {})(props.view.discover),
                  rows: props.view.rows.map((row) =>
                      row.found?.length
                          ? {
                                ...row,
                                found: row.found.map((item) => {
                                    const state = item.state;
                                    return state.kind === "ready" || state.kind === "failed"
                                        ? {
                                              ...item,
                                              state: {
                                                  ...state,
                                                  onImport: () => {
                                                      untell(item.id);
                                                      state.onImport();
                                                  },
                                              },
                                          }
                                        : item;
                                }),
                            }
                          : row,
                  ),
              }
            : props.view;
    const current = page(view, props.serverLabel, setRemoving, props.onExternalOpen);
    const ai = view.kind === "inference" ? view : undefined;
    const found = ai?.rows.flatMap((row) => row.found ?? []) ?? [];
    // Told together once the imports have settled, so several failures are one dialog.
    const failures = found.some((item) => item.state.kind === "importing")
        ? []
        : found.flatMap((item) =>
              item.state.kind === "failed" && !told.has(`${item.id}\n${item.state.message}`)
                  ? [{ id: item.id, label: item.label, message: item.state.message }]
                  : [],
          );
    const dialog = ai?.dialog;
    const account = removing
        ? ai?.rows.flatMap((row) => row.accounts).find((item) => item.id === removing)
        : undefined;
    const removal = account?.removal;
    const cancel = () => setRemoving(undefined);
    const steps = cloudOnboardingStepsBar(
        props.steps,
        props.currentStep,
        !ai
            ? undefined
            : dialog?.phase === "done"
              ? 1
              : dialog?.phase === "waiting" || dialog?.phase === "busy"
                ? 0.75
                : dialog || ai.rows.some((row) => row.accounts.length > 0)
                  ? 0.5
                  : 0.25,
    );
    if (dialog && chatGptDeviceSetupShown(dialog))
        return (
            <ChatGptDeviceSetup
                dialog={dialog}
                page={{
                    backdrop: { appearance: props.appearance, kind: "sky" },
                    steps,
                    help: <OnboardingHelp onExternalOpen={props.onExternalOpen} />,
                }}
            />
        );
    return (
        <>
            <SetupPage
                {...(props.action ? { action: props.action } : {})}
                {...(props.alternative
                    ? { secondary: props.alternative }
                    : props.skip
                      ? { secondary: { ...props.skip, label: "Skip for now" } }
                      : {})}
                {...(props.footnote && props.action?.disabled ? { footnote: props.footnote } : {})}
                {...(props.completionStatus ? { status: { label: props.completionStatus } } : {})}
                {...(props.exit ? { exit: { ...props.exit, label: "Save and exit" } } : {})}
                backdrop={{ appearance: props.appearance, kind: "sky" }}
                className={
                    props.view.kind === "inference" ||
                    props.view.kind === "plugins" ||
                    props.view.kind === "computer" ||
                    (props.view.kind === "payment" &&
                        props.view.ask === "method" &&
                        props.view.promotion)
                        ? "happy-cloud-onboarding happy-cloud-onboarding--wide"
                        : "happy-cloud-onboarding"
                }
                {...(current.art === undefined ? {} : { art: current.art })}
                // The control's room is held on the AI step whether or not it says anything.
                {...(ai
                    ? {
                          actionLead: <CloudOnboardingDiscoverControl discover={ai.discover} />,
                          style: {
                              "--happy-cloud-provider-count": ai.rows.length,
                          } as CSSProperties,
                      }
                    : {})}
                copy={current.copy}
                data-testid="cloud-onboarding-screen"
                help={<OnboardingHelp onExternalOpen={props.onExternalOpen} />}
                placement={ai || current.stack ? "stack" : "top"}
                steps={steps}
                title={current.title}
                transitionKey={props.currentStep}
            >
                {current.body}
            </SetupPage>
            {dialog ? <CloudOnboardingProviderDialog {...dialog} /> : null}
            {failures.length > 0 && !dialog && !account
                ? ((close) => (
                      <ModalOverlay onDismiss={close}>
                          <Modal
                              data-testid="cloud-onboarding-import-failed"
                              footer={
                                  <Button onClick={close} variant="primary">
                                      Close
                                  </Button>
                              }
                              onClose={close}
                              size="medium"
                              title={
                                  failures.length === 1
                                      ? `Couldn’t import ${failures[0]!.label}`
                                      : `Couldn’t import ${String(failures.length)} sign-ins`
                              }
                          >
                              {/* Each stays in the list with its Import, to try again from there. */}
                              <ul className="happy-cloud-import-failures">
                                  {failures.map((failure) => (
                                      <li
                                          className="happy-cloud-import-failures__item"
                                          key={failure.id}
                                      >
                                          {failures.length > 1 ? (
                                              <span className="happy-cloud-import-failures__name">
                                                  {failure.label}
                                              </span>
                                          ) : null}
                                          <span>{failure.message}</span>
                                      </li>
                                  ))}
                              </ul>
                          </Modal>
                      </ModalOverlay>
                  ))(() =>
                      setTold((before) => {
                          const next = new Set(before);
                          for (const failure of failures)
                              next.add(`${failure.id}\n${failure.message}`);
                          return next;
                      }),
                  )
                : null}
            {account && removal && removal.kind !== "suggestion" && !dialog ? (
                <ModalOverlay onDismiss={cancel}>
                    <ConfirmPopover
                        tone="danger"
                        title={
                            removal.kind === "team"
                                ? "Remove this team account?"
                                : "Remove this account?"
                        }
                        message={
                            removal.kind === "team"
                                ? `Everyone on the team will lose access to ${account.label} in Happy.`
                                : `Happy Cloud will remove ${account.label}. Your provider account stays intact.`
                        }
                        confirmLabel="Remove"
                        onCancel={cancel}
                        onConfirm={() => {
                            cancel();
                            if (!removal.disabled) removal.onRemove();
                        }}
                    />
                </ModalOverlay>
            ) : null}
        </>
    );
}
