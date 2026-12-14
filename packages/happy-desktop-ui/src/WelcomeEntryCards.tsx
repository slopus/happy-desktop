import { Badge } from "./Badge";
import { Button } from "./Button";
import { HappyScanCode } from "./HappyScanCode";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { Spinner } from "./Spinner";

/** The live code on "I started from mobile", as the host keeps it. */
export type WelcomeHandoffCode =
    /** On its way, or being renewed. */
    | { readonly kind: "loading" }
    /** Scannable now: the payload exactly as Happy's scanner reads it. */
    | { readonly kind: "code"; readonly data: string }
    /** A phone scanned it: its emoji, in the code's place, while it is confirmed there. */
    | { readonly kind: "claimed"; readonly emoji: readonly string[] }
    /** No code could be had; it is asked again by itself, or now. */
    | { readonly kind: "offline"; readonly message: string; onRetry(): void };

export interface WelcomeEntryCard {
    readonly title: string;
    readonly copy: string;
    readonly tag?: string;
}

export interface WelcomeEntryCardsProps {
    /** "I started from mobile", with its code; absent where this shell cannot sign in from a phone. */
    readonly handoff?: WelcomeEntryCard & {
        readonly caption: string;
        readonly code: WelcomeHandoffCode;
        /**
         * Told when the card comes on screen and leaves it, so the host
         * keeps its code live only while it is there to scan.
         */
        attach?(element: Element | null): (() => void) | undefined;
    };
    readonly selfHost: WelcomeEntryCard & {
        readonly actionLabel: string;
        readonly busy?: boolean;
        /** How the setup it started is going: under its action. */
        readonly status?: { readonly text: string; readonly tone?: "problem" } | null;
        onAction(): void;
    };
    readonly cloud: WelcomeEntryCard & {
        readonly actionLabel: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
}

/** The code's disc, and the emoji's room once a phone has it: one box. */
const CODE_SIZE = 200;

function CardHead(props: WelcomeEntryCard) {
    return (
        <div className="happy-welcome-entry__head">
            <h2 className="happy-welcome-entry__title">
                {props.title}
                {props.tag ? (
                    <span aria-hidden className="happy-welcome-entry__tag">
                        <Badge label={props.tag} variant="outline" />
                    </span>
                ) : null}
            </h2>
            <p className="happy-welcome-entry__copy">{props.copy}</p>
        </div>
    );
}

function HandoffBody(props: { readonly code: WelcomeHandoffCode; readonly caption: string }) {
    const { code } = props;
    return (
        <div className="happy-welcome-entry__code" data-state={code.kind}>
            <div className="happy-welcome-entry__code-room" style={{ height: CODE_SIZE }}>
                {code.kind === "code" ? (
                    <HappyScanCode
                        data={code.data}
                        data-testid="welcome-handoff-code"
                        size={CODE_SIZE}
                    />
                ) : code.kind === "claimed" ? (
                    <MobileDirectEmoji emoji={code.emoji} size={48} />
                ) : code.kind === "offline" ? (
                    <span className="happy-welcome-entry__code-note" role="status">
                        {code.message}
                    </span>
                ) : (
                    <span
                        aria-label="Getting a code…"
                        className="happy-welcome-entry__code-placeholder"
                        role="status"
                        style={{ width: CODE_SIZE, height: CODE_SIZE }}
                    >
                        <Spinner size={18} />
                    </span>
                )}
            </div>
            <div className="happy-welcome-entry__caption">
                {code.kind === "claimed" ? (
                    <span role="status">Tap “They Match” on your phone</span>
                ) : code.kind === "offline" ? (
                    <Button onClick={code.onRetry} size="small" variant="ghost">
                        Try again
                    </Button>
                ) : (
                    props.caption
                )}
            </div>
        </div>
    );
}

/** "I started from mobile": told when it comes on screen and leaves, so its code is live only then. */
function HandoffCard({ attach, ...card }: NonNullable<WelcomeEntryCardsProps["handoff"]>) {
    return (
        <section
            className="happy-welcome-entry__card"
            data-card="handoff"
            data-testid="welcome-entry-handoff"
            ref={attach}
        >
            <CardHead {...card} />
            <HandoffBody caption={card.caption} code={card.code} />
        </section>
    );
}

/**
 * C-403 WelcomeEntryCards — the first launch's three ways in, side by side:
 * finishing a setup begun on a phone, whose live code is already there to
 * scan; Happy on this computer; and a new Happy Cloud server. Each card says
 * what it is for; the two that start something end in an equal action, and
 * the code's room is held whatever the code is doing, so nothing moves.
 */
export function WelcomeEntryCards(props: WelcomeEntryCardsProps) {
    return (
        <div
            className="happy-welcome-entry"
            data-cards={props.handoff ? 3 : 2}
            data-happy-desktop-ui="welcome-entry-cards"
        >
            {props.handoff ? <HandoffCard {...props.handoff} /> : null}
            <section
                className="happy-welcome-entry__card"
                data-card="self-host"
                data-testid="welcome-entry-self-host"
            >
                <CardHead {...props.selfHost} />
                <div className="happy-welcome-entry__foot">
                    <Button
                        className="happy-welcome-entry__action"
                        loading={props.selfHost.busy}
                        onClick={props.selfHost.onAction}
                        size="large"
                    >
                        {props.selfHost.actionLabel}
                    </Button>
                    <p
                        className="happy-welcome-entry__status"
                        data-tone={props.selfHost.status?.tone}
                        role="status"
                    >
                        {props.selfHost.status?.text}
                    </p>
                </div>
            </section>
            <section
                className="happy-welcome-entry__card"
                data-card="cloud"
                data-testid="welcome-entry-cloud"
            >
                <CardHead {...props.cloud} />
                <div className="happy-welcome-entry__foot">
                    <Button
                        className="happy-welcome-entry__action"
                        disabled={props.cloud.disabled}
                        onClick={props.cloud.onAction}
                        size="large"
                    >
                        {props.cloud.actionLabel}
                    </Button>
                    <p className="happy-welcome-entry__status" />
                </div>
            </section>
        </div>
    );
}
