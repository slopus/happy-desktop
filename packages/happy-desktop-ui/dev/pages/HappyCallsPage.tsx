import { HappyVoiceSettings } from "../../src/HappyVoiceSettings";
import type {
    ConversationCall,
    ConversationCallEntry,
    ConversationCallPerson,
} from "happy-desktop-state";
import type { ReactNode } from "react";
import {
    HappyCallBar,
    HappyCallControls,
    HappyCallDock,
    type HappyCallBarProps,
} from "../../src/HappyCallBar";
import { HappyCallButton, type HappyCallButtonProps } from "../../src/HappyCallButton";
import { HappyCallIncoming } from "../../src/HappyCallIncoming";
import { HappyCallJoinBanner } from "../../src/HappyCallJoinBanner";
import { HappyCallMicrophoneNotice } from "../../src/HappyCallMicrophoneNotice";
import {
    HappyCallEntryCard,
    HappyCallRowActionsContext,
    type HappyCallRowActions,
} from "../../src/HappyCallRow";
import { Sidebar } from "../../src/Sidebar";
import { SidebarFooter } from "../../src/SidebarFooter";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-403";

/* Calls 2 minutes 5 seconds in, on a pinned clock. */
const clock = () => 125_000;
const MODES = ["light", "dark"] as const;
type Mode = (typeof MODES)[number];

const ADA = { id: "u-ada", name: "Ada Lovelace" };
const GRACE = { id: "u-grace", name: "Grace Hopper" };
const ALAN = { id: "u-alan", name: "Alan Turing" };
const KATHERINE = { id: "u-katherine", name: "Katherine Johnson" };

const noop = () => undefined;

/** Both appearances side by side, each on its own stage. */
function Modes(props: { children: (mode: Mode) => ReactNode }) {
    return (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
            {MODES.map((mode) => (
                <ThemeScope key={mode} mode={mode}>
                    {props.children(mode)}
                </ThemeScope>
            ))}
        </div>
    );
}

/** The status bar as the app draws it with the reader in a call, or rung. */
function StatusBar(props: {
    mode: Mode;
    call?: ReactNode;
    voice?: ReactNode;
    width?: number;
    height?: number;
}) {
    return (
        <ThemeScope mode={props.mode}>
            <div
                style={{
                    border: "1px solid var(--divider)",
                    display: "flex",
                    height: `${String(props.height ?? 120)}px`,
                    overflow: "hidden",
                    width: `${String(props.width ?? 330)}px`,
                }}
            >
                <Sidebar
                    activeItemId=""
                    footer={
                        <SidebarFooter
                            call={props.call}
                            onSettingsOpen={noop}
                            theme={{
                                appearance: props.mode,
                                mode: props.mode,
                                onModeSelect: noop,
                            }}
                            voice={props.voice}
                        />
                    }
                    onItemSelect={noop}
                    sections={[]}
                    style={{ width: "100%" }}
                />
            </div>
        </ThemeScope>
    );
}

const LIVE_PEOPLE: HappyCallBarProps["people"] = [
    { ...ADA, connected: true, speaking: false, self: true },
    { ...GRACE, connected: true, speaking: true },
    { ...ALAN, connected: false, speaking: false },
];

const BARS: readonly {
    id: string;
    label: string;
    detail: string;
    bar: HappyCallBarProps;
    muted?: boolean;
    connecting?: boolean;
    microphone?: "opening" | "on" | "unavailable";
    notice?: ReactNode;
}[] = [
    {
        id: "00-agent",
        label: "Call with an agent",
        detail: "The agent and the caller, with no recording",
        bar: {
            state: "live",
            title: "Trip planning",
            people: [
                LIVE_PEOPLE[0]!,
                { id: "agent", name: "Trip planning", connected: true, speaking: true },
            ],
            recording: false,
            since: 0,
            clock: () => 31_000,
        },
    },
    {
        id: "01-starting",
        label: "In call: starting",
        detail: "The server has not answered yet: “Joining…”, the badge already on",
        bar: { state: "starting", title: "#design", people: [] },
        connecting: true,
    },
    {
        id: "02-ringing",
        label: "In call: ringing",
        detail: "A direct message's call waits for its answer",
        bar: {
            state: "ringing",
            title: GRACE.name,
            people: [{ ...ADA, connected: true, speaking: false, self: true }],
        },
    },
    {
        id: "03-live",
        label: "In call: normal",
        detail: "The speaker's face rings green; faces not yet heard are faded",
        bar: { state: "live", title: "#design", since: 0, clock, people: LIVE_PEOPLE },
    },
    {
        id: "04-muted",
        label: "In call: muted",
        detail: "Microphone slashed on a red wash in the phone's slot",
        bar: {
            state: "live",
            title: "#design",
            since: 0,
            clock,
            people: [
                { ...ADA, connected: true, speaking: false, self: true },
                { ...GRACE, connected: true, speaking: false },
                { ...ALAN, connected: true, speaking: false },
                { ...KATHERINE, connected: true, speaking: false },
            ],
        },
        muted: true,
    },
    {
        id: "05-microphone",
        label: "In call: microphone unavailable",
        detail: "The microphone could not be opened or was lost: the call goes on, heard. The mute slot is amber and asks for it again; the card over the bar says why, with Try again",
        bar: { state: "live", title: "#design", since: 0, clock, people: LIVE_PEOPLE },
        microphone: "unavailable",
        notice: (
            <HappyCallMicrophoneNotice
                onRetry={noop}
                reason="Check microphone permissions, then try again."
            />
        ),
    },
    {
        id: "06-microphone-retry",
        label: "In call: asking for the microphone again",
        detail: "Try again pressed: it works in place, the card holding until the microphone opens or says why not",
        bar: { state: "live", title: "#design", since: 0, clock, people: LIVE_PEOPLE },
        microphone: "unavailable",
        notice: (
            <HappyCallMicrophoneNotice
                onRetry={noop}
                reason="Check microphone permissions, then try again."
                retrying
            />
        ),
    },
    {
        id: "06b-microphone-system",
        label: "In call: microphone off in System Settings",
        detail: "macOS has the microphone turned off for Happy: the card says where to allow it, with Open Settings beside Try again",
        bar: { state: "live", title: "#design", since: 0, clock, people: LIVE_PEOPLE },
        microphone: "unavailable",
        notice: (
            <HappyCallMicrophoneNotice
                onRetry={noop}
                onSettingsOpen={noop}
                reason="Allow Happy in System Settings › Privacy & Security › Microphone."
            />
        ),
    },
    {
        id: "07-reconnecting",
        label: "In call: reconnecting",
        detail: "The relay dropped or refused the session: the call stays, its clock gives way to “Reconnecting…” while a fresh credential is fetched and the relay dialed again",
        bar: {
            state: "reconnecting",
            title: "#design",
            people: [{ ...ADA, connected: false, speaking: false, self: true }, GRACE].map(
                (person) => ({ ...person, connected: false, speaking: false }),
            ),
        },
    },
];

const BUTTONS: readonly { id: string; label: string; props: HappyCallButtonProps }[] = [
    {
        id: "agent",
        label: "Call an agent",
        props: {
            state: "idle",
            voiceOffer: { name: "ElevenLabs Voice", pricePerMinuteMicros: 120000 },
            onStart: noop,
            onLeave: noop,
        },
    },
    { id: "idle", label: "No call", props: { state: "idle", onStart: noop, onLeave: noop } },
    {
        id: "progress",
        label: "In progress",
        props: { state: "inProgress", onStart: noop, onLeave: noop },
    },
    { id: "joined", label: "Joined", props: { state: "joined", onStart: noop, onLeave: noop } },
    {
        id: "asking",
        label: "Asked first",
        props: { state: "idle", defaultAsking: true, onStart: noop, onLeave: noop },
    },
    {
        id: "offline",
        label: "Offline",
        props: {
            state: "idle",
            unavailable: "You're offline. Happy will reconnect when your connection is back.",
            onStart: noop,
            onLeave: noop,
        },
    },
];

const person = (who: { id: string; name: string }) => ({ userId: who.id, name: who.name });
const card = (
    id: string,
    patch: Partial<ConversationCall> & { readonly startedBy?: ConversationCallPerson },
): ConversationCallEntry => {
    const { startedBy, ...call } = patch;
    return {
        kind: "call",
        id: `message-${id}`,
        callId: id,
        sequence: id,
        occurredAt: 0,
        startedBy: startedBy ?? person(GRACE),
        call: {
            status: "ended",
            startedAt: 0,
            outcome: "connected",
            durationMs: 754_000,
            people: [GRACE, ADA, ALAN].map(person),
            recording: { status: "ready", durationMs: 754_000 },
            ...call,
        },
    };
};
/** A call message whose call is not read yet, or that the server no longer has. */
const pending = (id: string, status: "loading" | "unavailable"): ConversationCallEntry => ({
    kind: "call",
    id: `message-${id}`,
    callId: id,
    sequence: id,
    occurredAt: 0,
    startedBy: person(GRACE),
    call: { status },
});

const CARDS: readonly {
    label: string;
    entry: ConversationCallEntry;
    own?: boolean;
    joined?: boolean;
}[] = [
    {
        label: "Ringing, the reader calling",
        own: true,
        joined: true,
        entry: card("ringing", {
            status: "ringing",
            outcome: null,
            durationMs: null,
            startedBy: person(ADA),
            people: [person(ADA)],
            recording: { status: "recording" },
        }),
    },
    {
        label: "In progress",
        entry: card("active", {
            status: "active",
            outcome: null,
            durationMs: null,
            recording: { status: "recording" },
        }),
    },
    {
        label: "In progress, the reader in it",
        joined: true,
        entry: card("active-joined", {
            status: "active",
            outcome: null,
            durationMs: null,
            people: [GRACE, ADA, ALAN, KATHERINE].map(person),
            recording: { status: "recording" },
        }),
    },
    { label: "Ended, recording ready", entry: card("ready", {}) },
    { label: "Ended, recording playing", entry: card("playing", {}) },
    {
        label: "Ended, recording saving",
        entry: card("saving", { recording: { status: "recording" } }),
    },
    {
        label: "Ended, recording processing",
        entry: card("processing", { durationMs: 42_000, recording: { status: "processing" } }),
    },
    {
        label: "Ended, recording failed",
        entry: card("failed", { recording: { status: "failed" } }),
    },
    { label: "Ended, recording would not play", entry: card("unplayable", {}) },
    {
        label: "Missed",
        entry: card("missed", {
            outcome: "missed",
            durationMs: 45_000,
            people: [person(GRACE)],
            recording: { status: "none" },
        }),
    },
    {
        label: "Declined",
        own: true,
        entry: card("declined", {
            outcome: "declined",
            durationMs: 8_000,
            startedBy: person(ADA),
            people: [person(ADA)],
            recording: { status: "none" },
        }),
    },
    {
        label: "Didn't connect",
        own: true,
        entry: card("not-connected", {
            outcome: "notConnected",
            durationMs: 0,
            startedBy: person(ADA),
            people: [person(ADA)],
            recording: { status: "failed" },
        }),
    },
    { label: "Not read yet", entry: pending("loading", "loading") },
    { label: "Call unavailable", entry: pending("gone", "unavailable") },
];

const ACTIONS: HappyCallRowActions = {
    playback: { callId: "playing", status: "playing", positionRead: () => 83_000 },
    playbackFailure: {
        callId: "unplayable",
        message: "This recording couldn’t be played.",
    },
    onPlay: noop,
    onPause: noop,
    onSeek: noop,
    onJoin: noop,
};
const { onJoin: _join, ...JOINED_ACTIONS } = ACTIONS;

const enabledVoice = {
    pluginId: "elevenlabs_voice",
    name: "ElevenLabs Voice",
    provider: "ElevenLabs",
    enabled: true,
    pricePerMinuteMicros: 120000,
};
export function HappyCallsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Voice calls in channels and direct messages, drawn as the chat's own cards: each call in the transcript on its starter's side with its recording's player, the join card over the composer, the status bar while in a call, and the cards standing over it — a call ringing, a call without its microphone. Every call is recorded, and every surface says so."
            title="Voice calls"
        >
            <Specimen
                detail="A call in the transcript is a chat card at a file card's width (420px): its glyph in the 40px slot, how it went and when, who was in it, and under a hairline what it offers. The card's height is fixed by its state. A call that never connected says so and has no player"
                label="Call cards"
                number="01"
            >
                <Modes>
                    {(mode) => (
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "16px",
                                padding: "16px",
                                background: "var(--groupped-background)",
                                width: "460px",
                            }}
                        >
                            {CARDS.map((entry) => (
                                <div
                                    key={`${mode}-${entry.label}`}
                                    style={{ display: "flex", flexDirection: "column", gap: "6px" }}
                                >
                                    <small style={{ color: "var(--text-secondary)" }}>
                                        {entry.label}
                                    </small>
                                    <HappyCallRowActionsContext
                                        value={entry.joined ? JOINED_ACTIONS : ACTIONS}
                                    >
                                        <HappyCallEntryCard
                                            clock={clock}
                                            entry={entry.entry}
                                            own={entry.own ?? false}
                                            time="3:04 PM"
                                        />
                                    </HappyCallRowActionsContext>
                                </div>
                            ))}
                        </div>
                    )}
                </Modes>
            </Specimen>
            <Specimen
                detail="Over a channel's composer while its call is on, as the same card at the composer's width: how long, the recorded notice, who is in it, and Join · the reader in it · joining leaves the reader's other call"
                label="Call in progress"
                number="02"
            >
                <Modes>
                    {() => (
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                padding: "16px",
                                background: "var(--surface)",
                                width: "640px",
                            }}
                        >
                            <HappyCallJoinBanner
                                clock={clock}
                                joined={false}
                                onJoin={noop}
                                people={[GRACE, ALAN]}
                                since={0}
                            />
                            <HappyCallJoinBanner
                                clock={clock}
                                joined
                                onJoin={noop}
                                people={[ADA, GRACE, ALAN, KATHERINE]}
                                since={0}
                            />
                            <HappyCallJoinBanner
                                busy
                                clock={clock}
                                joined={false}
                                onJoin={noop}
                                people={[GRACE]}
                                since={0}
                            />
                        </div>
                    )}
                </Modes>
            </Specimen>
            {BARS.map((entry) => (
                <Specimen
                    detail={entry.detail}
                    key={entry.id}
                    label={entry.label}
                    number={`03.${entry.id.slice(0, 2)}`}
                >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                        {MODES.map((mode) => (
                            <StatusBar
                                call={
                                    <HappyCallDock>
                                        <HappyCallBar
                                            {...entry.bar}
                                            controls={
                                                <HappyCallControls
                                                    connecting={entry.connecting ?? false}
                                                    microphone={entry.microphone ?? "on"}
                                                    muted={entry.muted ?? false}
                                                    onLeave={noop}
                                                    onMicrophoneRetry={noop}
                                                    onMutedChange={noop}
                                                />
                                            }
                                        />
                                        {entry.notice}
                                    </HappyCallDock>
                                }
                                height={entry.notice ? 300 : 140}
                                key={mode}
                                mode={mode}
                            />
                        ))}
                    </div>
                </Specimen>
            ))}
            <Specimen
                detail="290px, the sidebar at Happy's 1100 × 760 window · 250px, the narrowest: faces go first, then the call's length; the title ellipsizes and the Recording badge always stays"
                label="Sidebar widths"
                number="04"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                    {([290, 250] as const).map((width) => (
                        <StatusBar
                            call={
                                <HappyCallDock>
                                    <HappyCallBar
                                        {...BARS[2]!.bar}
                                        controls={
                                            <HappyCallControls
                                                muted={false}
                                                onLeave={noop}
                                                onMutedChange={noop}
                                            />
                                        }
                                    />
                                </HappyCallDock>
                            }
                            height={140}
                            key={width}
                            mode="light"
                            width={width}
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="A direct message rings the reader: a call card stands over the status bar with the caller's face, that the call is recorded, Decline and Accept · in a group direct message · busy: answering ends the call they are in"
                label="Incoming call"
                number="05"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                    {MODES.map((mode) => (
                        <StatusBar
                            call={
                                <HappyCallIncoming
                                    caller={GRACE}
                                    onAccept={noop}
                                    onDecline={noop}
                                />
                            }
                            height={300}
                            key={mode}
                            mode={mode}
                        />
                    ))}
                    <StatusBar
                        call={
                            <HappyCallIncoming
                                busy
                                caller={GRACE}
                                onAccept={noop}
                                onDecline={noop}
                                title="Grace Hopper, Alan Turing"
                            />
                        }
                        height={300}
                        mode="light"
                    />
                </div>
            </Specimen>
            <Specimen
                detail="On the channel's strip: start a call, join the one in progress (green), or leave it (red). Starting or joining first asks, in place, with the recorded notice"
                label="Call button"
                number="06"
            >
                <Modes>
                    {() => (
                        <div
                            style={{
                                display: "flex",
                                gap: "24px",
                                padding: "12px",
                                justifyContent: "flex-end",
                                background: "var(--surface)",
                                width: "840px",
                                height: "200px",
                                alignItems: "flex-start",
                            }}
                        >
                            {BUTTONS.map((button) => (
                                <span
                                    key={button.id}
                                    style={{ display: "flex", gap: "8px", alignItems: "center" }}
                                >
                                    <HappyCallButton {...button.props} />
                                    <small>{button.label}</small>
                                </span>
                            ))}
                        </div>
                    )}
                </Modes>
            </Specimen>
            <Specimen
                label="Cloud Voice settings"
                number="05"
                detail="The current provider and its per-minute rate"
            >
                <Modes>
                    {() => (
                        <HappyVoiceSettings
                            plugins={[enabledVoice]}
                            offer={enabledVoice}
                            onPluginsOpen={noop}
                        />
                    )}
                </Modes>
            </Specimen>
        </ComponentPage>
    );
}
