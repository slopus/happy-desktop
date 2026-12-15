import type { ReactNode } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { LiquidMetalMark } from "./LiquidMetalMark";
import { QRCode } from "./QRCode";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { Spinner } from "./Spinner";
import mobilePhoneStillUrl from "./assets/animations/stills/mobile-phone.webp?inline";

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
    /** The title's second line, lighter: every card has one, or none does. */
    readonly subtitle?: string;
    readonly tag?: string;
}

/**
 * How the cards ask to be taken: a button at each foot with the phone's code
 * in the third (`code`), a button in all three (`button`), or each whole card
 * pressed, with a chevron at its corner (`card`).
 */
export type WelcomeEntryCardsStyle = "code" | "button" | "card";

export interface WelcomeEntryCardsProps {
    readonly style?: WelcomeEntryCardsStyle;
    /** Each card's icon beside its title and words; none when absent. */
    readonly icons?: boolean;
    readonly selfHost: WelcomeEntryCard & {
        readonly points: readonly string[];
        readonly actionLabel: string;
        readonly busy?: boolean;
        /** How the setup it started is going: under its action. */
        readonly status?: { readonly text: string; readonly tone?: "problem" } | null;
        onAction(): void;
    };
    readonly cloud: WelcomeEntryCard & {
        readonly points: readonly string[];
        readonly actionLabel: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
    /** "I started setup on my phone", with its code; absent where this shell cannot sign in from a phone. */
    readonly handoff?: WelcomeEntryCard & {
        readonly copy?: string;
        readonly points?: readonly string[];
        readonly code: WelcomeHandoffCode;
        /** Without the code on the card: its action, which shows the code. */
        readonly actionLabel?: string;
        onAction?(): void;
        /**
         * Told when the card comes on screen and leaves it, so the host
         * keeps its code live only while it is there to scan.
         */
        attach?(element: Element | null): (() => void) | undefined;
    };
}

/** The code's room, held whatever the code is doing. */
const CODE_SIZE = 148;
/** As tall as the title's two lines. */
const ICON_SIZE = 48;

function CardHead(props: {
    readonly title: string;
    readonly subtitle?: string;
    readonly tag?: string;
    readonly icon?: ReactNode;
    readonly children: ReactNode;
}) {
    return (
        <div className="happy-welcome-entry__head">
            <div className="happy-welcome-entry__words">
                <h2 className="happy-welcome-entry__title">
                    {props.title}
                    {props.tag ? (
                        <span aria-hidden className="happy-welcome-entry__tag">
                            <Badge label={props.tag} variant="outline" />
                        </span>
                    ) : null}
                    {props.subtitle ? (
                        <span className="happy-welcome-entry__subtitle">{props.subtitle}</span>
                    ) : null}
                </h2>
                {props.children}
            </div>
            {props.icon ? (
                <span aria-hidden className="happy-welcome-entry__icon">
                    {props.icon}
                </span>
            ) : null}
        </div>
    );
}

/** Self-host's server: two racks, as tall as the title's two lines. */
function ServerIcon() {
    return (
        <svg
            fill="none"
            height={ICON_SIZE}
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
            width={ICON_SIZE}
        >
            <rect height="8" rx="2" ry="2" width="20" x="2" y="2" />
            <rect height="8" rx="2" ry="2" width="20" x="2" y="14" />
            <line x1="6" x2="6.01" y1="6" y2="6" />
            <line x1="6" x2="6.01" y1="18" y2="18" />
        </svg>
    );
}

function Points(props: { readonly points: readonly string[] }) {
    return (
        <ul className="happy-welcome-entry__points">
            {props.points.map((point) => (
                <li key={point}>{point}</li>
            ))}
        </ul>
    );
}

function HandoffCode(props: { readonly code: WelcomeHandoffCode }) {
    const { code } = props;
    return (
        <div className="happy-welcome-entry__code" data-state={code.kind}>
            {code.kind === "code" ? (
                <QRCode
                    data={code.data}
                    data-testid="welcome-handoff-code"
                    mark="happy"
                    size={CODE_SIZE}
                />
            ) : code.kind === "claimed" ? (
                <MobileDirectEmoji emoji={code.emoji} size={48} />
            ) : code.kind === "offline" ? (
                <span className="happy-welcome-entry__code-note" role="status">
                    {code.message}
                    <Button
                        className="happy-welcome-entry__retry"
                        onClick={code.onRetry}
                        size="small"
                        variant="ghost"
                    >
                        Try again
                    </Button>
                </span>
            ) : (
                <span aria-label="Getting a code…" role="status">
                    <Spinner size={18} />
                </span>
            )}
        </div>
    );
}

/** "I started setup on my phone": told when it comes on screen and leaves, so its code is live only then. */
function HandoffCard({
    attach,
    icons,
    style,
    ...card
}: NonNullable<WelcomeEntryCardsProps["handoff"]> & {
    readonly icons?: boolean;
    readonly style: WelcomeEntryCardsStyle;
}) {
    return (
        <Card
            card="handoff"
            onAction={card.onAction}
            attach={style === "code" ? attach : undefined}
            style={style}
        >
            <CardHead
                icon={
                    icons ? (
                        <img
                            alt=""
                            draggable={false}
                            height={ICON_SIZE}
                            src={mobilePhoneStillUrl}
                        />
                    ) : undefined
                }
                subtitle={card.subtitle}
                tag={card.tag}
                title={card.title}
            >
                {card.points ? <Points points={card.points} /> : null}
                {card.copy ? <p className="happy-welcome-entry__copy">{card.copy}</p> : null}
            </CardHead>
            {style === "code" ? (
                <HandoffCode code={card.code} />
            ) : style === "button" ? (
                <Foot label={card.actionLabel ?? ""} onAction={card.onAction} />
            ) : null}
        </Card>
    );
}

/** A card: a section with its own action at its foot, or, as `card`, one button with a chevron at its corner. */
function Card({ attach, ...props }: {
    readonly card: "self-host" | "cloud" | "handoff";
    readonly style: WelcomeEntryCardsStyle;
    readonly attach?: (element: Element | null) => (() => void) | undefined;
    readonly disabled?: boolean;
    readonly onAction?: () => void;
    readonly children: ReactNode;
}) {
    if (props.style === "card")
        return (
            <button
                className="happy-welcome-entry__card"
                data-card={props.card}
                data-pressable=""
                data-testid={`welcome-entry-${props.card}`}
                disabled={props.disabled}
                onClick={props.onAction}
                type="button"
            >
                {props.children}
                <span aria-hidden className="happy-welcome-entry__chevron">
                    <Ionicon name="chevron-forward" size={18} />
                </span>
            </button>
        );
    return (
        <section
            className="happy-welcome-entry__card"
            data-card={props.card}
            data-testid={`welcome-entry-${props.card}`}
            ref={attach}
        >
            {props.children}
        </section>
    );
}

function Foot(props: {
    readonly label: string;
    readonly busy?: boolean;
    readonly disabled?: boolean;
    readonly status?: { readonly text: string; readonly tone?: "problem" } | null;
    readonly onAction?: () => void;
}) {
    return (
        <div className="happy-welcome-entry__foot">
            <Button
                className="happy-welcome-entry__action"
                disabled={props.disabled}
                loading={props.busy}
                onClick={props.onAction}
                size="large"
            >
                {props.label}
            </Button>
            {props.status ? (
                <p
                    className="happy-welcome-entry__status"
                    data-tone={props.status.tone}
                    role="status"
                >
                    {props.status.text}
                </p>
            ) : null}
        </div>
    );
}

/**
 * C-403 WelcomeEntryCards — the first launch's three ways in, three equal
 * cards: Self-host Happy, Happy Cloud, and finishing a setup begun on a
 * phone, whose code is already up to scan. Each card reads title first, then
 * what it is, then its action; the phone's action is its code.
 */
export function WelcomeEntryCards(props: WelcomeEntryCardsProps) {
    const style = props.style ?? "code";
    const pressable = style === "card";
    return (
        <div
            className="happy-welcome-entry"
            data-cards={props.handoff ? 3 : 2}
            data-happy-desktop-ui="welcome-entry-cards"
            data-style={style}
        >
            <Card card="self-host" onAction={props.selfHost.onAction} style={style}>
                <CardHead
                    icon={props.icons ? <ServerIcon /> : undefined}
                    subtitle={props.selfHost.subtitle}
                    tag={props.selfHost.tag}
                    title={props.selfHost.title}
                >
                    <Points points={props.selfHost.points} />
                </CardHead>
                {pressable ? null : (
                    <Foot
                        busy={props.selfHost.busy}
                        label={props.selfHost.actionLabel}
                        onAction={props.selfHost.onAction}
                        status={props.selfHost.status}
                    />
                )}
            </Card>
            <Card
                card="cloud"
                disabled={props.cloud.disabled}
                onAction={props.cloud.onAction}
                style={style}
            >
                <CardHead
                    icon={
                        props.icons ? (
                            <LiquidMetalMark moving={false} size={ICON_SIZE} />
                        ) : undefined
                    }
                    subtitle={props.cloud.subtitle}
                    tag={props.cloud.tag}
                    title={props.cloud.title}
                >
                    <Points points={props.cloud.points} />
                </CardHead>
                {pressable ? null : (
                    <Foot
                        disabled={props.cloud.disabled}
                        label={props.cloud.actionLabel}
                        onAction={props.cloud.onAction}
                    />
                )}
            </Card>
            {props.handoff ? (
                <HandoffCard {...props.handoff} icons={props.icons} style={style} />
            ) : null}
        </div>
    );
}
