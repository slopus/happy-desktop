import type { ConversationCallEntry } from "happy-desktop-state";
import type { ReactNode } from "react";
import { HappyCallBar, HappyCallControls, type HappyCallBarProps } from "../../src/HappyCallBar";
import { HappyCallButton, type HappyCallButtonProps } from "../../src/HappyCallButton";
import { HappyCallIncoming } from "../../src/HappyCallIncoming";
import { HappyCallJoinBanner } from "../../src/HappyCallJoinBanner";
import {
    HappyCallRow,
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

const ADA = { id: "u-ada", name: "Ada Lovelace" };
const GRACE = { id: "u-grace", name: "Grace Hopper" };
const ALAN = { id: "u-alan", name: "Alan Turing" };
const KATHERINE = { id: "u-katherine", name: "Katherine Johnson" };

/** The status bar as the app draws it with the reader in a call, or rung. */
function StatusBar(props: {
    mode: "light" | "dark";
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
                            onSettingsOpen={() => {}}
                            theme={{
                                appearance: props.mode,
                                mode: props.mode,
                                onModeSelect: () => {},
                            }}
                            voice={props.voice}
                        />
                    }
                    onItemSelect={() => {}}
                    sections={[]}
                    style={{ width: "100%" }}
                />
            </div>
        </ThemeScope>
    );
}

const BARS: readonly {
    id: string;
    label: string;
    detail: string;
    bar: HappyCallBarProps;
    muted?: boolean;
    connecting?: boolean;
}[] = [
    {
        id: "01-starting",
        label: "Starting",
        detail: "The server has not answered yet: “Starting…”, the badge already on",
        bar: { state: "starting", title: "#design", people: [] },
        connecting: true,
    },
    {
        id: "02-ringing",
        label: "Ringing",
        detail: "A direct message's call waits for its answer",
        bar: {
            state: "ringing",
            title: GRACE.name,
            people: [{ ...ADA, connected: true, speaking: false, self: true }],
        },
    },
    {
        id: "03-live",
        label: "Live, someone speaking",
        detail: "The speaker's face rings green; faces not yet heard are faded",
        bar: {
            state: "live",
            title: "#design",
            since: 0,
            clock,
            people: [
                { ...ADA, connected: true, speaking: false, self: true },
                { ...GRACE, connected: true, speaking: true },
                { ...ALAN, connected: false, speaking: false },
            ],
        },
    },
    {
        id: "04-muted",
        label: "Muted",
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
        id: "05-reconnecting",
        label: "Reconnecting",
        detail: "The relay dropped: the call stays, its clock gives way to “Reconnecting…”",
        bar: {
            state: "reconnecting",
            title: "#design",
            people: [{ ...ADA, connected: false, speaking: false, self: true }],
        },
    },
];

const BUTTONS: readonly { id: string; label: string; props: HappyCallButtonProps }[] = [
    {
        id: "idle",
        label: "No call",
        props: { state: "idle", onStart: () => {}, onLeave: () => {} },
    },
    {
        id: "progress",
        label: "In progress",
        props: { state: "inProgress", onStart: () => {}, onLeave: () => {} },
    },
    {
        id: "joined",
        label: "Joined",
        props: { state: "joined", onStart: () => {}, onLeave: () => {} },
    },
    {
        id: "offline",
        label: "Offline",
        props: {
            state: "idle",
            unavailable: "This server is offline.",
            onStart: () => {},
            onLeave: () => {},
        },
    },
];

const people = [ADA, GRACE].map((person) => ({ userId: person.id, name: person.name }));
const row = (id: string, patch: Partial<ConversationCallEntry>): ConversationCallEntry => ({
    kind: "call",
    id,
    sequence: id,
    occurredAt: 0,
    status: "ended",
    endReason: "hangup",
    durationMs: 754_000,
    people,
    recording: { status: "ready", durationMs: 754_000 },
    ...patch,
});

const ROWS: readonly { label: string; entry: ConversationCallEntry }[] = [
    {
        label: "Ringing",
        entry: row("c1", {
            status: "ringing",
            endReason: null,
            durationMs: null,
            recording: { status: "recording" },
        }),
    },
    {
        label: "In progress",
        entry: row("c2", {
            status: "active",
            endReason: null,
            durationMs: null,
            recording: { status: "recording" },
        }),
    },
    {
        label: "Missed",
        entry: row("c3", {
            endReason: "missed",
            durationMs: null,
            people: people.slice(0, 1),
            recording: { status: "none" },
        }),
    },
    {
        label: "Declined",
        entry: row("c4", {
            endReason: "declined",
            durationMs: null,
            people: people.slice(0, 1),
            recording: { status: "none" },
        }),
    },
    { label: "Processing", entry: row("c5", { recording: { status: "processing" } }) },
    { label: "Ready", entry: row("c6", {}) },
    { label: "Playing", entry: row("c7", {}) },
    { label: "Failed", entry: row("c8", { recording: { status: "failed" } }) },
];

const ROW_ACTIONS: HappyCallRowActions = {
    playback: { callId: "c7", status: "playing", positionRead: () => 83_000 },
    onPlay: () => {},
    onPause: () => {},
    onJoin: () => {},
};

export function HappyCallsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Voice calls in channels and direct messages: the status bar while in a call, the ringing card, the strip's call button, the join banner over the composer, and each call's row in the transcript with its recording. Every call is recorded, and every surface says so."
            title="Voice calls"
        >
            {BARS.map((entry) => (
                <Specimen
                    detail={entry.detail}
                    key={entry.id}
                    label={entry.label}
                    number={entry.id.slice(0, 2)}
                >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                        {MODES.map((mode) => (
                            <StatusBar
                                call={<HappyCallBar {...entry.bar} />}
                                key={mode}
                                mode={mode}
                                voice={
                                    <HappyCallControls
                                        connecting={entry.connecting ?? false}
                                        muted={entry.muted ?? false}
                                        onLeave={() => {}}
                                        onMutedChange={() => {}}
                                    />
                                }
                            />
                        ))}
                    </div>
                </Specimen>
            ))}
            <Specimen
                detail="290px, the sidebar at Happy's 1100 × 760 window · 250px, the narrowest: the title goes first, then faces, then the call's length; the Recording badge always stays"
                label="Sidebar widths"
                number="05b"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                    {([290, 250] as const).map((width) => (
                        <StatusBar
                            call={<HappyCallBar {...BARS[2]!.bar} />}
                            key={width}
                            mode="light"
                            voice={
                                <HappyCallControls
                                    muted={false}
                                    onLeave={() => {}}
                                    onMutedChange={() => {}}
                                />
                            }
                            width={width}
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="A direct message rings the reader: the card stands over the status bar with the recorded notice, Decline and Accept · busy: answering ends the call they are in"
                label="Incoming call"
                number="06"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                    {MODES.map((mode) => (
                        <StatusBar
                            call={
                                <HappyCallIncoming
                                    caller={GRACE}
                                    onAccept={() => {}}
                                    onDecline={() => {}}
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
                                onAccept={() => {}}
                                onDecline={() => {}}
                                title="Grace Hopper, Alan Turing"
                            />
                        }
                        height={300}
                        mode="light"
                    />
                </div>
            </Specimen>
            <Specimen
                detail="On the channel's strip: start a call, join the one in progress (accent), or leave it (red). Starting or joining first asks, with the recorded notice"
                label="Call button"
                number="07"
            >
                {MODES.map((mode) => (
                    <ThemeScope key={mode} mode={mode}>
                        <div
                            style={{
                                display: "flex",
                                gap: "24px",
                                padding: "12px",
                                justifyContent: "flex-end",
                                background: "var(--surface)",
                                width: "720px",
                                alignItems: "center",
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
                    </ThemeScope>
                ))}
            </Specimen>
            <Specimen
                detail="Over a channel's composer while its call is on: who is in it, how long, the recorded notice, and Join"
                label="Call in progress"
                number="08"
            >
                {MODES.map((mode) => (
                    <ThemeScope key={mode} mode={mode}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                padding: "12px",
                                width: "560px",
                            }}
                        >
                            <HappyCallJoinBanner
                                clock={clock}
                                joined={false}
                                onJoin={() => {}}
                                people={[GRACE, ALAN]}
                                since={0}
                            />
                            <HappyCallJoinBanner
                                clock={clock}
                                joined
                                onJoin={() => {}}
                                people={[ADA, GRACE, ALAN, KATHERINE]}
                                since={0}
                            />
                        </div>
                    </ThemeScope>
                ))}
            </Specimen>
            <Specimen
                detail="Each call in the transcript where it started: how it went, who was in it, and its recording, which plays every voice at its offset"
                label="Call rows"
                number="09"
            >
                <HappyCallRowActionsContext value={ROW_ACTIONS}>
                    {MODES.map((mode) => (
                        <ThemeScope key={mode} mode={mode}>
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    padding: "12px",
                                    background: "var(--surface)",
                                    width: "620px",
                                }}
                            >
                                {ROWS.map((entry) => (
                                    <HappyCallRow entry={entry.entry} key={entry.label} />
                                ))}
                            </div>
                        </ThemeScope>
                    ))}
                </HappyCallRowActionsContext>
            </Specimen>
        </ComponentPage>
    );
}
