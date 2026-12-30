import { formatList, t } from "happy-desktop-i18n";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ConfirmPopover } from "./ConfirmPopover";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import useThisComputerPicture from "./assets/onboarding/use-this-computer.webp?inline";
import {
    CloudOnboardingComputerBody,
    cloudOnboardingComputerCopy,
    cloudOnboardingComputerIntro,
    type CloudOnboardingComputerBodyProps,
} from "./CloudOnboardingComputer";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "./CloudOnboardingProviderDialog";
import { ChatGptDeviceSetup, chatGptDeviceSetupShown } from "./ChatGptDeviceSetup";
import {
    CloudOnboardingPhoneSignInCode,
    type CloudOnboardingPhoneSignIn,
} from "./CloudOnboardingPhoneSignIn";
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
    type SetupPageSecondaryAction,
    type SetupPageTemplate,
} from "./SetupPage";
import { TextField } from "./TextField";
import { Button } from "./Button";
import type { ThemeMode } from "./ThemeScope";
import { Icon } from "./Icon";
import { LottieScene } from "./LottieScene";
import { messageParts } from "./messageParts";
import { phoneAppFirstStep, PhoneAppDownload, PhoneAppStrong } from "./PhoneApp";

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
    /**
     * The credit a card earns this reader now; absent once claimed or not
     * theirs to claim, when the page keeps its calm words over the perks.
     */
    readonly offer?: {
        /** The page's title, such as "$10 to try everything". */
        readonly headline: string;
        /** The amount, formatted, such as "$10". */
        readonly credit: string;
        readonly expiresInDays: number;
    };
    /** What credit buys, up to eight; none leaves the list out. */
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
          /**
           * The chat's card: ChatGPT's sign-in, apart from `dialog`, so it
           * waits for the browser in its row while another is added.
           */
          readonly signIn?: CloudOnboardingProviderDialogProps;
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
          /** A phone signed in to this server; the gate is done. */
          readonly registered: boolean;
          /** The email the reader signs in to Happy Cloud with, to use on the phone too. */
          readonly email?: string;
          /** Signing the phone in from here. Absent where this computer cannot. */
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
          /**
           * For `credit`: the team's agents run on Happy Inference and cannot
           * answer until credit is added.
           */
          readonly required?: boolean;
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
           * check it yet. `notifications`: the reader's consent to mobile
           * notifications, which the page's action records.
           */
          readonly reason: "waitForAdmin" | "update" | "unavailable" | "notifications";
          /** The step, as the bar names it. */
          readonly step: string;
          /** For `waitForAdmin`: the owners who can finish it, by name. */
          readonly owners?: readonly string[];
      };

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
    /**
     * Why the action is not available yet, said quietly above it while it is
     * not, when there is no skip. Passed for as long as the step may say it,
     * `null` included, so its room is held once the action opens.
     */
    readonly footnote?: string | null;
    /** Another way through the step, in skip's place, such as "Set up manually". */
    readonly alternative?: SetupPageSecondaryAction;
    /** A message shown throughout the final handoff, independent of the gate's action. */
    readonly completionStatus?: string;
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

/** The reserved line under a body where a refusal is said, for pages drawn like these steps. */
export const CloudOnboardingHint = Hint;

/** Said on the steps that name the server and the reader: nothing chosen there is final. */
export function cloudOnboardingChangeLater(): string {
    return t().onboarding.cloudOnboarding.changeLater;
}

/** The picture a step that asks for one draws above its title: a server's or a person's. */
export const CLOUD_ONBOARDING_PICTURE_SIDE = 96;
/** The card offer's mirror ball. */
const CLOUD_ONBOARDING_OFFER_ART_SIDE = 96;

/** Show Pairing QR, while the phone step offers to sign the phone in from here. */
function phoneSignInAction(
    phone: CloudOnboardingPhoneSignIn | undefined,
): SetupPageAction | undefined {
    return phone?.kind === "offered"
        ? { label: t().onboarding.desktopMobile.showQr, onSelect: phone.onShow }
        : undefined;
}

/** Using this computer: the page's own action, its spinner the only sign of setting up. */
function thisComputerAction(
    view: Extract<CloudOnboardingView, { readonly kind: "computer" }>,
): SetupPageAction | undefined {
    if (view.setup !== "app") return undefined;
    const words = t().onboarding.computer;
    const progress = view.progress?.kind ?? "idle";
    return {
        busy: progress === "working",
        disabled: progress === "connected",
        label:
            progress === "failed"
                ? t().common.action.tryAgain
                : progress === "connected"
                  ? words.connected
                  : words.use({ os: view.hostOs }),
        onSelect: () => view.onUse?.(),
    };
}

/** The phone is signed in, in the stores' place. */
function PhoneSignedIn() {
    return (
        <span className="happy-cloud-onboarding__done" data-size="large">
            <Icon name="check" size={18} />
            {t().onboarding.cloudOnboarding.signedInOnPhone}
        </span>
    );
}

/**
 * A gate's title, words, body and picture, as the walkthrough's page draws
 * them and the onboarding chat's step card draws them too.
 */
export function cloudOnboardingStepPage(
    view: CloudOnboardingView,
    serverLabel: string | undefined,
    onConfirm: (id: string) => void,
    onErrorOpen: (id: string) => void,
): {
    readonly title: string;
    readonly copy: ReactNode;
    readonly body: ReactNode;
    /** The picture the step asks for, above its title. */
    readonly art?: ReactNode;
    /** The page's template where it is not a list. */
    readonly template?: SetupPageTemplate;
} {
    const words = t().onboarding.cloudOnboarding;
    const server = serverLabel ?? words.yourServer;
    switch (view.kind) {
        case "profile":
            return {
                title: words.profileTitle,
                // One paragraph, as on Create your server: who sees it, then
                // that it can change.
                copy: messageParts(words.profileCopy, {
                    server: (
                        <strong className="happy-cloud-onboarding__copy-strong">{server}</strong>
                    ),
                    later: words.changeLater,
                }),
                art: <ProfileSetupPhoto {...view} side={CLOUD_ONBOARDING_PICTURE_SIDE} />,
                template: "form",
                body: <ProfileSetupFields {...view} />,
            };
        case "inference":
            return {
                title: words.aiTitle,
                copy: words.aiCopy,
                body: (
                    <>
                        <CloudOnboardingProviderRows
                            onConfirm={onConfirm}
                            onErrorOpen={onErrorOpen}
                            rows={view.rows}
                        />
                        {view.error ? <Hint text={view.error} /> : null}
                    </>
                ),
            };
        case "plugins":
            return {
                title: words.toolsTitle,
                copy: view.github || view.loading ? words.toolsGithub : words.toolsPlugins,
                body: <CloudOnboardingToolsBody {...view} />,
            };
        case "computer": {
            const { kind: _kind, required, shared, ...body } = view;
            const said = cloudOnboardingComputerCopy({
                reader: view.reader,
                serverName: server,
                required,
                shared,
                setup: view.setup ?? "command",
                hostOs: view.hostOs,
            });
            // With nothing else to say, how a machine connects is the page's copy.
            const intro = said.copy === "";
            return {
                title: said.title,
                copy: intro
                    ? cloudOnboardingComputerIntro({
                          serverName: server,
                          ...(view.access ? { access: view.access } : {}),
                      })
                    : said.copy,
                // Asking to use this computer: this computer joined to the cloud, over the title.
                ...(view.setup === "app"
                    ? {
                          template: "status" as const,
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
                body: (
                    <CloudOnboardingComputerBody
                        {...body}
                        serverName={server}
                        {...(intro ? { introShown: false as const } : {})}
                    />
                ),
            };
        }
        case "teammates":
            return {
                title: words.teamTitle,
                copy: words.teamCopy({ server }),
                body: (
                    <div
                        className="happy-cloud-onboarding__invite"
                        data-happy-desktop-ui="cloud-onboarding-teammates"
                    >
                        <div className="happy-cloud-onboarding__invite-row">
                            <TextField
                                aria-label={words.email}
                                autoFocus
                                className="happy-cloud-onboarding__email"
                                disabled={view.busy}
                                fullWidth
                                onSubmit={view.onInvite}
                                onValueChange={view.onEmailChange}
                                placeholder={t().onboarding.examples.workEmail}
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
                                {words.invite}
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
                                        {words.inviteLink}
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
                                            {words.anyoneWithLink}
                                        </span>
                                    )}
                                </span>
                                <span className="happy-cloud-onboarding__row-action">
                                    {view.link ? (
                                        <CopyButton
                                            caption={t().common.action.copy}
                                            label={words.copyInviteLink}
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
                                            {words.createLink}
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
                                                    ? words.sending
                                                    : invite.delivery === "sent"
                                                      ? words.invited
                                                      : words.notSent}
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
            if (view.registered)
                return {
                    template: "status",
                    title: words.phoneConnectedTitle,
                    copy: words.phoneConnectedCopy,
                    body: (
                        <div
                            className="happy-cloud-onboarding__stores"
                            data-happy-desktop-ui="cloud-onboarding-mobile"
                        >
                            <PhoneSignedIn />
                        </div>
                    ),
                };
            // Happy first, then the code that signs the phone in: it is made
            // on a press, so its five minutes start with Happy already there.
            if (view.phone?.kind === "offered")
                return {
                    title: words.phoneTitle,
                    copy: t().onboarding.desktopMobile.downloadCopy,
                    body: <PhoneAppDownload note={t().onboarding.desktopMobile.afterDownload} />,
                };
            if (view.phone)
                return {
                    title: t().onboarding.desktopMobile.linkPhoneTitle,
                    copy: words.phoneLinkCopy({ server }),
                    body: <CloudOnboardingPhoneSignInCode phone={view.phone} />,
                };
            // No code can sign a phone in from here: where to get Happy, and
            // how to sign in to this server on the phone with the same account.
            return {
                title: words.phoneTitle,
                copy: words.phoneCopy({ server }),
                body: (
                    <PhoneAppDownload
                        steps={[
                            phoneAppFirstStep(),
                            messageParts(words.phonePick, {
                                cloud: <PhoneAppStrong>Happy Cloud</PhoneAppStrong>,
                            }),
                            view.email
                                ? messageParts(words.phoneSignInWith, {
                                      email: <PhoneAppStrong>{view.email}</PhoneAppStrong>,
                                  })
                                : words.phoneSameEmail,
                            messageParts(words.phoneJoin, {
                                server: <PhoneAppStrong>{server}</PhoneAppStrong>,
                            }),
                        ]}
                    />
                ),
            };
        }
        case "payment":
            if (view.ask === "method" && view.promotion) return cardOffer(view, view.promotion);
            return {
                title: view.ask === "method" ? words.methodTitle : words.creditTitle,
                copy:
                    view.ask === "method"
                        ? words.methodCopy
                        : view.required
                          ? words.creditRequired({ server })
                          : words.creditOptional({ server }),
                body: (
                    <div
                        className="happy-cloud-onboarding__payment"
                        data-happy-desktop-ui="cloud-onboarding-payment"
                    >
                        <div className="happy-cloud-onboarding__note">
                            <span className="happy-cloud-onboarding__note-title">
                                <Icon name="lock" size={14} />
                                {view.ask === "method" ? words.paymentMethod : words.balance}
                                {view.testMode ? (
                                    <Tag label={words.testMode} tone="attention" />
                                ) : null}
                            </span>
                            <span className="happy-cloud-onboarding__figure">
                                {view.ask === "method"
                                    ? (view.method ?? words.nothingOnFile)
                                    : (view.balance ?? "…")}
                            </span>
                            <p className="happy-cloud-onboarding__note-text">{view.detail}</p>
                        </div>
                        {view.ask === "credit" && view.amounts && view.onAmountSelect ? (
                            <div
                                aria-label={words.amount}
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
                            text={view.error ?? (view.waiting ? words.finishInBrowser : undefined)}
                        />
                    </div>
                ),
            };
        case "notice":
            return {
                ...notices()[view.reason](view.step, view.owners ?? []),
                template: "status",
            };
    }
}

/**
 * The card step selling the credit a card earns: the mirror ball over the
 * server's headline, the reward, and what the credit buys.
 */
function cardOffer(
    view: Extract<CloudOnboardingView, { readonly kind: "payment" }>,
    promotion: CloudOnboardingPromotion,
): ReturnType<typeof cloudOnboardingStepPage> {
    const words = t().onboarding.cloudOnboarding;
    const offer = promotion.offer;
    const title = offer?.headline ?? words.addCard;
    return {
        title,
        copy: offer
            ? words.offerCopy({ credit: offer.credit, days: offer.expiresInDays })
            : words.cardCopy,
        art: (
            <LottieScene
                name="mirror-ball"
                replayLabel={t().onboarding.welcome.replay({ title })}
                size={CLOUD_ONBOARDING_OFFER_ART_SIDE}
            />
        ),
        template: "form",
        body: (
            <div
                className="happy-cloud-onboarding__offer"
                data-happy-desktop-ui="cloud-onboarding-offer"
            >
                {promotion.perks.length > 0 ? (
                    <ul aria-label={words.perksLabel} className="happy-cloud-onboarding__perks">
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
                {/* One quiet line under the perks: how the card is kept, or,
                in its place, what went wrong or what it waits on. */}
                <span
                    className="happy-cloud-onboarding__offer-method"
                    data-happy-desktop-ui="cloud-onboarding-hint"
                    data-tone={view.error ? "attention" : undefined}
                    role="status"
                >
                    {view.error ? (
                        view.error
                    ) : view.waiting ? (
                        words.finishInBrowser
                    ) : (
                        <>
                            <Icon name="lock" size={14} />
                            {view.method ?? words.stripeKeeps}
                            {view.testMode ? <Tag label={words.testMode} tone="attention" /> : null}
                        </>
                    )}
                </span>
            </div>
        ),
    };
}

/** "Olga", "Olga or Sam", "Olga, Sam or Ana": who the reader is waiting on. */
function ownersText(owners: readonly string[]): string {
    const words = t().onboarding.cloudOnboarding;
    if (owners.length === 0) return words.anOwner;
    if (owners.length === 1) return owners[0]!;
    return words.ownersOr({
        // A plain list in the language's own separators; "or" before the last is the message's.
        others: formatList(owners.slice(0, -1), { type: "unit", style: "short" }),
        last: owners[owners.length - 1]!,
    });
}

function notices(): Readonly<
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
> {
    const words = t().onboarding.cloudOnboarding;
    return {
        waitForAdmin: (step, owners) => ({
            title: words.waitTitle,
            copy: words.waitCopy({ owners: ownersText(owners), step }),
            body: (
                <NoticeMark
                    icon="clock"
                    next={owners.length === 1 ? words.waitNextOne : words.waitNextMany}
                />
            ),
        }),
        update: () => ({
            title: words.updateTitle,
            copy: words.updateCopy,
            body: <NoticeMark icon="arrow-down" next={words.updateNext} />,
        }),
        unavailable: (step) => ({
            title: words.almostTitle,
            copy: words.almostCopy({ step }),
            body: <NoticeMark icon="clock" next={words.almostNext} />,
        }),
        // The same words as the chat's card; its action turns them on.
        notifications: () => ({
            title: t().onboarding.chatStep.titleNotifications,
            copy: t().onboarding.chatStepMore.notificationsBody,
            body: null,
        }),
    };
}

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
            label={t().onboarding.cloudOnboarding.stepsLabel}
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
    // The finding whose error the reader opened: told only when asked, never by itself.
    const [errorShown, setErrorShown] = useState<string>();
    const view = props.view;
    const current = cloudOnboardingStepPage(view, props.serverLabel, setRemoving, setErrorShown);
    const ai = view.kind === "inference" ? view : undefined;
    const failure = ai?.rows
        .flatMap((row) => row.found ?? [])
        .find((item) => item.id === errorShown);
    const failed = failure?.state.kind === "failed" ? failure.state : undefined;
    const dialog = ai?.dialog;
    const account = removing
        ? ai?.rows.flatMap((row) => row.accounts).find((item) => item.id === removing)
        : undefined;
    const removal = account?.removal;
    const cancel = () => setRemoving(undefined);
    const phone = view.kind === "mobileApp" && !view.registered ? view.phone : undefined;
    // While the phone signs in there is nothing to continue to: the step moves on by itself.
    const action = phone
        ? phoneSignInAction(phone)
        : (props.action ?? (view.kind === "computer" ? thisComputerAction(view) : undefined));
    const skip = props.skip
        ? { ...props.skip, label: t().onboarding.cloudOnboarding.skipForNow }
        : undefined;
    // "Advanced" is a quiet way through the step; a skip stands beside it.
    const advanced =
        view.kind === "computer" && view.setup === "app"
            ? {
                  disabled: false,
                  label: t().onboarding.computer.advanced,
                  onSelect: () => view.onRemote?.(),
              }
            : undefined;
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
                {...(action ? { action } : {})}
                {...(props.alternative
                    ? { secondary: props.alternative }
                    : advanced && skip
                      ? {
                            secondaryControls: (
                                <div className="happy-cloud-onboarding__ways">
                                    {[advanced, skip].map((way) => (
                                        <Button
                                            key={way.label}
                                            disabled={way.disabled}
                                            onClick={way.onSelect}
                                            size="large"
                                            variant="ghost"
                                        >
                                            {way.label}
                                        </Button>
                                    ))}
                                </div>
                            ),
                        }
                      : (advanced ?? skip)
                        ? { secondary: (advanced ?? skip)! }
                        : {})}
                {...(props.footnote === undefined || props.alternative || props.skip
                    ? {}
                    : { footnote: action?.disabled ? props.footnote : null })}
                {...(props.completionStatus ? { status: { label: props.completionStatus } } : {})}
                backdrop={{ appearance: props.appearance, kind: "sky" }}
                className={
                    view.kind === "payment" && view.ask === "method" && view.promotion
                        ? "happy-cloud-onboarding happy-cloud-onboarding--offer"
                        : phone
                          ? "happy-cloud-onboarding happy-cloud-onboarding--phone"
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
                template={current.template ?? "list"}
                steps={steps}
                title={current.title}
                transitionKey={props.currentStep}
            >
                {current.body}
            </SetupPage>
            {dialog ? <CloudOnboardingProviderDialog {...dialog} /> : null}
            {failure && failed && !dialog && !account
                ? ((close) => (
                      <ModalOverlay onDismiss={close}>
                          <Modal
                              data-testid="cloud-onboarding-import-failed"
                              footer={
                                  <Button onClick={close} variant="primary">
                                      {t().common.action.close}
                                  </Button>
                              }
                              onClose={close}
                              size="medium"
                              title={t().onboarding.cloudOnboarding.importFailed}
                          >
                              {/* What it is and where it was kept, as its row says, then why. */}
                              <div className="happy-cloud-import-failures">
                                  <span className="happy-cloud-import-failures__item">
                                      <span className="happy-cloud-import-failures__name">
                                          {failure.label}
                                      </span>
                                      <span>{failure.detail}</span>
                                  </span>
                                  <span className="happy-cloud-import-failures__item">
                                      {failed.message}
                                  </span>
                              </div>
                          </Modal>
                      </ModalOverlay>
                  ))(() => setErrorShown(undefined))
                : null}
            {account && removal && removal.kind !== "suggestion" && !dialog ? (
                <ModalOverlay onDismiss={cancel}>
                    <ConfirmPopover
                        tone="danger"
                        title={
                            removal.kind === "team"
                                ? t().onboarding.cloudOnboarding.removeTeamTitle
                                : t().onboarding.cloudOnboarding.removeTitle
                        }
                        message={
                            removal.kind === "team"
                                ? t().onboarding.cloudOnboarding.removeTeamMessage({
                                      account: account.label,
                                  })
                                : t().onboarding.cloudOnboarding.removeMessage({
                                      account: account.label,
                                  })
                        }
                        confirmLabel={t().common.action.remove}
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

export interface CloudOnboardingPhoneHandoffProps {
    onClose(): void;
    /** The server, as its rail tile names it. */
    readonly serverLabel?: string;
    readonly appStoreUrl: string | null;
    readonly playStoreUrl: string | null;
    /** The email the reader signs in with, to use on the phone too. */
    readonly email?: string;
    /** Signing the phone in from here. Absent where this computer cannot. */
    readonly phone?: CloudOnboardingPhoneSignIn;
    /** Back to the chat, leaving the step for later. */
    readonly skip?: Omit<SetupPageSecondaryAction, "label">;
    /** The agent's own words for the page and its Skip, where it gave them. */
    readonly copy?: {
        readonly title?: string;
        readonly body?: string;
        readonly skipLabel?: string;
    };
}

/** Phone instructions over the live conversation. Only Skip answers the card. */
export function CloudOnboardingPhoneHandoff(props: CloudOnboardingPhoneHandoffProps) {
    const words = t().onboarding.cloudOnboarding;
    const page = cloudOnboardingStepPage(
        {
            kind: "mobileApp",
            appStoreUrl: props.appStoreUrl,
            playStoreUrl: props.playStoreUrl,
            registered: false,
            ...(props.email ? { email: props.email } : {}),
            ...(props.phone ? { phone: props.phone } : {}),
        },
        props.serverLabel,
        () => undefined,
        () => undefined,
    );
    const show = phoneSignInAction(props.phone);
    // The agent's words are for getting Happy, not for the code that signs in.
    const copy = !props.phone || show ? props.copy : undefined;
    return (
        <ModalOverlay onDismiss={props.onClose} onEscape={props.onClose}>
            <Modal
                data-testid="cloud-onboarding-phone-handoff"
                onClose={props.onClose}
                size="large"
                title={
                    copy?.title ??
                    (props.phone && !show
                        ? t().onboarding.desktopMobile.linkPhoneTitle
                        : words.phoneTitle)
                }
                footer={
                    props.skip || show ? (
                        <>
                            {props.skip ? (
                                <Button
                                    disabled={props.skip.disabled}
                                    onClick={props.skip.onSelect}
                                    variant="secondary"
                                >
                                    {props.copy?.skipLabel ?? t().common.action.skip}
                                </Button>
                            ) : null}
                            {show ? (
                                <Button onClick={show.onSelect} variant="primary">
                                    {show.label}
                                </Button>
                            ) : null}
                        </>
                    ) : undefined
                }
            >
                <div className="happy-step-card-sheet">
                    <p>{copy?.body ?? page.copy}</p>
                    {page.body}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
