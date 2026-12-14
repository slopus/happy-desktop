import { partitionComponentProps } from "./componentProps";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { HappyCloudMark } from "./HappyCloudMark";
import { Icon } from "./Icon";
import { NightSkyShader, type NightSkyShaderMotion } from "./NightSkyShader";
import { OnboardingSky } from "./OnboardingSky";
import { WelcomeDeck, type WelcomeSlide } from "./WelcomeDeck";
/*
 * The same triple the settings surface offers, deliberately reused rather than
 * respelled here: an appearance chosen on this screen and one chosen in Settings
 * are the same window setting, and two declarations of it would eventually
 * disagree about what the third option is called.
 */
import type { HappyAgentAppearanceChoice } from "./pages/settings/HappyAgentGeneralSettings";
import { ScrollArea } from "./Scrollbar";
import { WindowDragRegion } from "./TitleBar";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { WelcomeWayToggle, type WelcomeWay } from "./WelcomeWayToggle";
import { WindowSheetHold } from "./WindowSheetHold";

export type WelcomeScreenBackdrop =
    | {
          readonly kind: "night-sky";
          /** `still` is the deterministic Blueprint and reduced-motion presentation. */
          readonly motion?: NightSkyShaderMotion;
      }
    /** Native iOS/Android grain gradient, with the matching light/dark palette. */
    | { readonly kind: "sky" };

/** One way in, chosen on the toggle: the primary action says and does what it says. */
export interface WelcomeScreenWay extends WelcomeWay {
    readonly actionLabel: string;
    readonly actionDisabled?: boolean;
    /** The action's work is under way, such as starting this computer's setup. */
    readonly actionBusy?: boolean;
    /**
     * One line between the toggle and the action about this way, such as
     * that it is already set up here. Its room is held on every way whenever
     * any way has one, so choosing moves nothing.
     */
    readonly note?: string;
    /** The Happy Cloud mark before the action's words, for a way into Happy Cloud. */
    readonly actionMark?: "happy-cloud";
    onAction(): void;
}

/**
 * A way back into a setup begun elsewhere, such as on a phone: under the
 * chosen way's action after "or", quieter than it, and the same whichever
 * way the toggle is on.
 */
export interface WelcomeScreenResume {
    readonly label: string;
    /** The Happy Cloud mark before the words, as on the way it resumes. */
    readonly mark?: "happy-cloud";
    readonly disabled?: boolean;
    onAction(): void;
}

export interface WelcomeScreenProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** At least one. The first is shown first. */
    readonly slides: readonly WelcomeSlide[];
    /** How long each slide holds; the deck's own fifteen seconds when absent. */
    readonly slideAdvanceMs?: number;
    /** Primary action label. Defaults to "Go Happy". */
    readonly actionLabel?: string;
    readonly actionDisabled?: boolean;
    /** The primary action takes focus with the screen, so Enter answers it. */
    readonly actionAutoFocus?: boolean;
    /** Optional decorative scenery behind the welcome deck. */
    readonly backdrop?: WelcomeScreenBackdrop;
    /** Ambient pictures between the backdrop and the deck, never information. */
    readonly decoration?: ReactNode;
    /** The primary action. Absent when `actions` or `ways` draws the flow's own. */
    onAction?(): void;
    /**
     * Where Happy runs, as the phones' first screen asks it: a toggle over the
     * primary action, whose words and press follow the way chosen. The first
     * way is chosen when the screen opens; `onAction` and `actionLabel` are
     * not used.
     */
    readonly ways?: {
        /** What the toggle chooses between, for anyone who cannot see it. */
        readonly label: string;
        readonly ways: readonly WelcomeScreenWay[];
        /** Opens on another way than the first, for a fixture that shows it. */
        readonly initial?: string;
        /**
         * One line under the action about the work a way started, whichever
         * way is chosen: how it is going, or why it failed. `null` holds its
         * room with nothing in it, so the line arriving moves nothing.
         */
        readonly status?: { readonly text: string; readonly tone?: "problem" } | null;
        /** Resuming a setup begun on another device, under the action whichever way is chosen. */
        readonly resume?: WelcomeScreenResume;
    };
    /** The window's top-right corner, for the ⋯ menu of what is not the point of the screen. */
    readonly menu?: ReactNode;
    /**
     * The flow's own ways forward in place of the primary and alternate
     * actions, such as the ways to sign in; the secondary action follows them.
     */
    readonly actions?: ReactNode;
    /**
     * Another way forward, under the primary action and as large, in the
     * secondary style. The secondary action follows it at the same spacing.
     */
    readonly alternateAction?: {
        readonly label: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
    /** A quieter second way in, under the primary action. */
    readonly secondaryAction?: {
        readonly label: string;
        /**
         * A short tag after the label, such as "Beta". It is drawn only: the
         * action is still called by its label.
         */
        readonly tag?: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
    /**
     * The step before this screen, pinned to the bottom-left corner as every
     * setup page's Back is, rather than under the actions.
     */
    readonly back?: {
        readonly label: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
    /** Between the deck and the actions, for what a flow reveals there. */
    readonly children?: ReactNode;
    /** A hidden, pointer-only press on the deck's art. */
    readonly onArtPress?: () => void;
    /** Which appearance this window is on. */
    readonly appearance: HappyAgentAppearanceChoice;
    /** Omit to leave out the corner switcher, on a screen inside the app. */
    onAppearanceChange?(appearance: HappyAgentAppearanceChoice): void;
    /**
     * Opened over the app rather than in place of it: the screen covers the
     * whole window, and a close button in the top-right corner, after `menu`,
     * and Esc, call this. The app under it is inert meanwhile, and focus
     * returns to it once the screen is gone.
     */
    onClose?(): void;
}

/**
 * The appearance cycle, and what the one button that drives it is called.
 *
 * A single control has to say two things a segmented group says by showing
 * them: which appearance the window is on, and which one pressing it produces.
 * A reader who cannot see the glyph gets both from the name; a reader who can
 * still gets the promise of what happens next, which "Theme" never gave them.
 */
const APPEARANCE_CYCLE: Record<
    HappyAgentAppearanceChoice,
    { readonly next: HappyAgentAppearanceChoice; readonly label: string }
> = {
    system: { next: "light", label: "Appearance follows the system. Switch to light." },
    light: { next: "dark", label: "Appearance is light. Switch to dark." },
    dark: { next: "system", label: "Appearance is dark. Switch to following the system." },
    midnight: { next: "system", label: "Appearance is midnight. Switch to following the system." },
    custom: { next: "system", label: "Appearance is custom. Switch to following the system." },
};

/**
 * C-250 WelcomeScreen — the first thing a new reader sees: one centred column of
 * big art, a title, a slogan, a row of dots, and the single button that leaves.
 *
 * The deck itself is C-276 WelcomeDeck, which owns the slides, their timing, and
 * the promise that nothing under the reader's pointer moves while it advances.
 * This screen is what that deck is standing in: the window it fills, the scenery
 * behind it, and the one button that leaves.
 *
 * It fills the window of an Electron app that draws no native title bar, so it
 * owns the drag lane across its own top 56px the way every other full-window
 * state does. The lane is an absolutely positioned overlay outside the flex
 * flow: the centred column is laid out as if it were not there, and it stays
 * pinned to the window's top edge rather than scrolling away with the content
 * at the minimum window height.
 *
 * The optional backdrop is also outside that flow: either one full-window
 * decorative WebGL canvas or the appearance-matched grain gradient, below every
 * control. Both are quietest behind the central copy, so the chosen light or
 * dark appearance remains authoritative.
 *
 * The appearance switcher in the opposite corner is out of that flow for the
 * same reason and one more: it exists on a screen whose whole argument is that
 * nothing moves under the pointer, so it must not be able to take a pixel from
 * the column no matter which of the three glyphs it is showing. It is the
 * bottom-right corner precisely because the drag lane owns the top, and the two
 * can never contend for the same 56px.
 *
 * Props only: the words are the app's, the layout and the timing are ours.
 */
export function WelcomeScreen(props: WelcomeScreenProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "slides",
        "slideAdvanceMs",
        "actionLabel",
        "actionDisabled",
        "actionAutoFocus",
        "backdrop",
        "decoration",
        "onAction",
        "ways",
        "menu",
        "actions",
        "alternateAction",
        "secondaryAction",
        "back",
        "children",
        "onArtPress",
        "appearance",
        "onAppearanceChange",
        "onClose",
    ]);
    // Which way the toggle is on: the screen's own, the press is what matters.
    const [chosen, chosenSet] = useState(
        () => local.ways?.initial ?? local.ways?.ways[0]?.id ?? "",
    );
    const way = local.ways
        ? (local.ways.ways.find((candidate) => candidate.id === chosen) ?? local.ways.ways[0])
        : undefined;
    const noted = local.ways?.ways.some((candidate) => candidate.note !== undefined) === true;
    const onClose = local.onClose;
    return (
        <div
            className={["happy-welcome-screen", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="welcome-screen"
            data-appearance={local.appearance}
            data-backdrop={local.backdrop?.kind}
            data-sheet={onClose ? "" : undefined}
            data-testid={local["data-testid"]}
            style={local.style}
            {...(onClose
                ? {
                      "aria-modal": true,
                      role: "dialog",
                      // Esc closes it wherever focus is, as the Cloud sheet does.
                      ref: (element: HTMLDivElement | null) => {
                          if (!element) return;
                          const document = element.ownerDocument;
                          const keyDown = (event: KeyboardEvent) => {
                              if (event.key !== "Escape" || event.defaultPrevented) return;
                              event.preventDefault();
                              onClose();
                          };
                          document.addEventListener("keydown", keyDown);
                          return () => document.removeEventListener("keydown", keyDown);
                      },
                  }
                : {})}
        >
            {/* The window has no native title bar behind this screen, so the
                screen itself has to provide somewhere to pick the window up.
                It is rendered here rather than beside the screen because this
                root is what establishes its positioning context. */}
            <WindowDragRegion />
            {/* Over the app, the app is out of reach until this closes. */}
            {onClose ? <WindowSheetHold /> : null}
            {local.backdrop?.kind === "night-sky" ? (
                <NightSkyShader
                    className="happy-welcome-screen__backdrop"
                    motion={local.backdrop.motion}
                />
            ) : null}
            {/* Decorative native scenery stays beneath the unchanged deck. */}
            {local.backdrop?.kind === "sky" ? (
                <OnboardingSky
                    appearance={local.appearance}
                    className="happy-welcome-screen__backdrop"
                />
            ) : null}
            {local.decoration}
            <ScrollArea
                className="happy-welcome-screen__view"
                data-happy-desktop-ui="welcome-view"
                viewportClassName="happy-welcome-screen__view-viewport"
            >
                <div className="happy-welcome-screen__body" data-happy-desktop-ui="welcome-body">
                    <WelcomeDeck
                        advanceMs={local.slideAdvanceMs}
                        label="Welcome slides"
                        onArtPress={local.onArtPress}
                        slides={local.slides}
                        tint={local.backdrop?.kind === "sky" ? "sky" : "surface"}
                    />

                    {local.children}

                    <div className="happy-welcome-screen__actions">
                        {local.actions}
                        {local.ways && way && !local.actions ? (
                            <div className="happy-welcome-screen__way">
                                <WelcomeWayToggle
                                    aria-label={local.ways.label}
                                    chosen={way.id}
                                    onChoose={chosenSet}
                                    ways={local.ways.ways}
                                />
                                {noted ? (
                                    <p
                                        className="happy-welcome-screen__way-note"
                                        data-happy-desktop-ui="welcome-way-note"
                                    >
                                        {way.note}
                                    </p>
                                ) : null}
                                <Button
                                    // eslint-disable-next-line jsx-a11y/no-autofocus -- a screen that asks one thing starts the keyboard there
                                    autoFocus={local.actionAutoFocus}
                                    className="happy-welcome-screen__action"
                                    data-way={way.id}
                                    disabled={way.actionDisabled}
                                    loading={way.actionBusy}
                                    onClick={way.onAction}
                                    size="large"
                                >
                                    {way.actionMark === "happy-cloud" ? (
                                        <HappyCloudMark
                                            className="happy-welcome-screen__action-mark"
                                            size={20}
                                        />
                                    ) : null}
                                    {way.actionLabel}
                                </Button>
                                {local.ways.resume ? (
                                    <div
                                        className="happy-welcome-screen__resume"
                                        data-happy-desktop-ui="welcome-resume"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="happy-welcome-screen__or"
                                        >
                                            or
                                        </span>
                                        <Button
                                            className="happy-welcome-screen__resume-action"
                                            disabled={local.ways.resume.disabled}
                                            onClick={local.ways.resume.onAction}
                                            // The same box and type as the way's action, so the two read as equals.
                                            size="large"
                                            variant="secondary"
                                        >
                                            {local.ways.resume.mark === "happy-cloud" ? (
                                                <HappyCloudMark
                                                    className="happy-welcome-screen__action-mark"
                                                    size={20}
                                                />
                                            ) : null}
                                            {local.ways.resume.label}
                                        </Button>
                                    </div>
                                ) : null}
                                {local.ways.status === undefined ? null : (
                                    <p
                                        className="happy-welcome-screen__way-status"
                                        data-happy-desktop-ui="welcome-way-status"
                                        data-tone={local.ways.status?.tone}
                                        role="status"
                                    >
                                        {local.ways.status?.text}
                                    </p>
                                )}
                            </div>
                        ) : null}
                        {local.onAction && !local.actions && !local.ways ? (
                            <Button
                                // eslint-disable-next-line jsx-a11y/no-autofocus -- a screen that asks one thing starts the keyboard there
                                autoFocus={local.actionAutoFocus}
                                className="happy-welcome-screen__action"
                                disabled={local.actionDisabled}
                                onClick={local.onAction}
                                size="large"
                            >
                                {local.actionLabel ?? "Go Happy"}
                            </Button>
                        ) : null}
                        {local.alternateAction && !local.actions ? (
                            <Button
                                className="happy-welcome-screen__alternate"
                                disabled={local.alternateAction.disabled}
                                onClick={local.alternateAction.onAction}
                                size="large"
                                variant="secondary"
                            >
                                {local.alternateAction.label}
                            </Button>
                        ) : null}
                        {local.secondaryAction ? (
                            <Button
                                className="happy-welcome-screen__secondary"
                                disabled={local.secondaryAction.disabled}
                                onClick={local.secondaryAction.onAction}
                                variant="ghost"
                            >
                                {local.secondaryAction.label}
                                {local.secondaryAction.tag ? (
                                    <span aria-hidden="true" className="happy-welcome-tag">
                                        <Badge
                                            label={local.secondaryAction.tag}
                                            variant="outline"
                                        />
                                    </span>
                                ) : null}
                            </Button>
                        ) : null}
                    </div>
                </div>
            </ScrollArea>

            {local.menu || onClose ? (
                <div className="happy-welcome-screen__menu">
                    {local.menu}
                    {onClose ? (
                        <Button
                            aria-label="Close"
                            className="happy-welcome-screen__close"
                            icon="close"
                            iconOnly
                            onClick={onClose}
                            variant="ghost"
                        />
                    ) : null}
                </div>
            ) : null}

            {local.back ? (
                <div className="happy-welcome-screen__back" data-happy-desktop-ui="welcome-back">
                    <Button
                        disabled={local.back.disabled}
                        icon="arrow-left"
                        onClick={local.back.onAction}
                        size="medium"
                        variant="ghost"
                    >
                        {local.back.label}
                    </Button>
                </div>
            ) : null}

            {/* Outside the scrollport as well as outside the flex flow: it is a
                corner of the window rather than the last item of a column, and
                it has to stay in that corner while a short window scrolls. */}
            {local.onAppearanceChange ? (
                <WelcomeAppearanceButton
                    appearance={local.appearance}
                    className="happy-welcome-screen__appearance"
                    onAppearanceChange={local.onAppearanceChange}
                    size="small"
                />
            ) : null}
        </div>
    );
}

/**
 * The welcome's one appearance control: a ghost icon button that shows the
 * appearance the window is on and, pressed, moves to the next one. Shared with
 * C-358 WelcomeChoice, which stands it beside the help button.
 */
export function WelcomeAppearanceButton(props: {
    readonly appearance: HappyAgentAppearanceChoice;
    readonly className?: string;
    readonly size: "small" | "medium";
    onAppearanceChange(appearance: HappyAgentAppearanceChoice): void;
}) {
    return (
        <Button
            aria-label={APPEARANCE_CYCLE[props.appearance].label}
            className={props.className}
            data-appearance={props.appearance}
            iconOnly
            onClick={() => props.onAppearanceChange(APPEARANCE_CYCLE[props.appearance].next)}
            size={props.size}
            variant="ghost"
        >
            {appearanceGlyph(props.appearance)}
        </Button>
    );
}

/**
 * The glyph for the appearance the window is on now — the state, not the
 * destination: the button's own name already says where pressing it goes, and a
 * glyph showing the next state would contradict the name beside it.
 *
 * `sun` and `moon` are the curated house names. Following the system has no
 * curated equivalent, so it addresses the upstream Ionicon directly, which is
 * what `Ionicon` is for: a half-filled disc is the conventional "whichever one
 * this machine is on" mark, and it cannot be mistaken for either of the two
 * states it sits between.
 */
function appearanceGlyph(appearance: HappyAgentAppearanceChoice) {
    if (appearance === "light") return <Icon name="sun" size={16} />;
    if (appearance === "dark") return <Icon name="moon" size={16} />;
    return <Ionicon name="contrast-outline" size={16} />;
}
