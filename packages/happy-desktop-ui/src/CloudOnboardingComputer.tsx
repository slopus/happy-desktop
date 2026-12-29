import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { SegmentedControl } from "./SegmentedControl";
import { SetupCommand } from "./SetupCommand";
import { Spinner } from "./Spinner";
import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";

/*
 * The computer step of a Happy Cloud server's onboarding. Where the app runs
 * this computer itself, it asks to use it, with "Advanced" for another
 * machine. Otherwise, and under "Advanced", it says in a few plain lines how
 * a machine connects, gives the command to run there and the other choices,
 * and lists the reader's computers as they join. Props only: what is on the
 * list and what each button does are the caller's.
 */

/** The system the app runs on. A Windows computer joins but runs no work yet. */
export type CloudOnboardingComputerOs = "mac" | "linux" | "windows";

/** Who is setting up: an owner has nobody to ask; a member's server card says the team reads along. */
export type CloudOnboardingComputerReader = "owner" | "member";

/** Where one computer on the list stands. */
export type CloudOnboardingComputerRowState =
    | { readonly kind: "online" }
    /** Not online yet: still joining, or waiting for its command to be run. */
    | { readonly kind: "joining" }
    | { readonly kind: "offline" }
    /** Online, but its system runs no agents' work yet. */
    | { readonly kind: "unsupported" }
    /** Its reason stands in the name's place. */
    | { readonly kind: "failed"; readonly reason: string };

export interface CloudOnboardingComputerRow {
    readonly id: string;
    readonly name: string;
    readonly os: CloudOnboardingComputerOs | "other";
    readonly state: CloudOnboardingComputerRowState;
    /** One quiet line under the name, such as what to do with a copied command. */
    readonly note?: string;
}

/**
 * The one-time setup commands, as the server issued them for one join URL
 * and token: macOS and Linux run the same one, Windows its own.
 */
export type CloudOnboardingComputerCommand =
    | { readonly kind: "minting" }
    | { readonly kind: "ready"; readonly unix: string; readonly windows: string }
    | { readonly kind: "failed"; readonly error: string };

/**
 * Who a machine joined by the command is for: `shared`, the whole team's;
 * `private`, the reader's own.
 */
export type CloudOnboardingComputerAccess = "shared" | "private";

/**
 * How this computer joins: `app`, the app runs it once the reader agrees to
 * it; `command`, a setup command copied to a terminal, for a remote server
 * or where the app has no runner.
 */
export type CloudOnboardingComputerSetup = "app" | "command";

/** Where the app's own runner stands, in the line under what using this computer means. */
export type CloudOnboardingComputerProgress =
    | { readonly kind: "idle" }
    /** Setting up; `label` says which part, such as "Downloading 42%". */
    | { readonly kind: "working"; readonly label: string }
    | { readonly kind: "connected" }
    | { readonly kind: "failed"; readonly reason: string };

export interface CloudOnboardingComputerBodyProps {
    readonly reader: CloudOnboardingComputerReader;
    /** `command` when absent. */
    readonly setup?: CloudOnboardingComputerSetup;
    /** With the app's runner: where it stands, once the reader pressed "Use this Mac". */
    readonly progress?: CloudOnboardingComputerProgress;
    /** With the app's runner: this Windows is too old to have a sandbox, which the step warns of. */
    readonly withoutSandbox?: true;
    /** With the app's runner: "Use this Mac", or "Try again" after it stopped. */
    onUse?(): void;
    /** With the app's runner: "Advanced", the command for another machine. */
    onRemote?(): void;
    /** In the command setup, where the app has a runner: back to using this computer. */
    onLocal?(): void;
    /** The server, as its rail tile names it. */
    readonly serverName: string;
    /** The system the app runs on. */
    readonly hostOs: CloudOnboardingComputerOs;
    /** Who the command's machine is for; `private` when absent. */
    readonly access?: CloudOnboardingComputerAccess;
    /** The command to run on another machine; absent with the app's runner. */
    readonly command?: CloudOnboardingComputerCommand;
    /** Every computer of the reader's that joined or is joining, newest last. */
    readonly computers: readonly CloudOnboardingComputerRow[];
    /** The command was copied. */
    onCommandCopy?(): void;
}

/** The title and the line under it. */
export function cloudOnboardingComputerCopy(props: {
    readonly reader: CloudOnboardingComputerReader;
    readonly serverName: string;
    /** The step is required. */
    readonly required: boolean;
    /** The team already has a shared computer the reader's agents may use. */
    readonly shared: boolean;
    readonly setup: CloudOnboardingComputerSetup;
    readonly hostOs: CloudOnboardingComputerOs;
}): { readonly title: string; readonly copy: string } {
    const words = t().onboarding.computer;
    if (props.setup === "app")
        return { title: words.useTitle({ os: props.hostOs }), copy: words.useCopy };
    const title = words.connectTitle;
    if (props.shared && !props.required)
        return { title, copy: words.sharedCopy({ server: props.serverName }) };
    if (props.reader === "member" && props.required)
        return { title, copy: words.requiredCopy({ server: props.serverName }) };
    return { title, copy: "" };
}

function Tag(props: { readonly label: string }) {
    return <span className="happy-computer-step__tag">{props.label}</span>;
}

const OS_GLYPH: Readonly<Record<CloudOnboardingComputerRow["os"], IoniconName>> = {
    mac: "logo-apple",
    linux: "logo-tux",
    windows: "logo-windows",
    other: "desktop-outline",
};

/**
 * One computer. Its state sits at the row's end in one fixed box, so the name
 * never moves as a spinner becomes a check. A failure's reason takes the
 * name's place, cut to fit, with the whole of it in the title; what the
 * installer said last goes under it in full, and the row grows down for it.
 */
function ComputerRow(props: { readonly row: CloudOnboardingComputerRow }) {
    const { row } = props;
    const { state } = row;
    const text = state.kind === "failed" ? state.reason : row.name;
    const words = t().onboarding.computer;
    return (
        <li
            className="happy-computer-step__computer"
            data-happy-desktop-ui="cloud-onboarding-computer"
            data-state={state.kind}
            title={
                state.kind === "failed"
                    ? row.note
                        ? words.failedTitleNote({
                              name: row.name,
                              reason: state.reason,
                              note: row.note,
                          })
                        : words.failedTitle({ name: row.name, reason: state.reason })
                    : undefined
            }
        >
            <span aria-hidden className="happy-computer-step__computer-mark">
                <Ionicon name={OS_GLYPH[row.os]} size={14} />
            </span>
            <span className="happy-computer-step__computer-text">
                <span className="happy-computer-step__computer-name">{text}</span>
                {row.note ? (
                    <span className="happy-computer-step__computer-note">{row.note}</span>
                ) : null}
            </span>
            <span className="happy-computer-step__computer-state">
                {state.kind === "online" ? (
                    <span
                        aria-label={words.online}
                        className="happy-computer-step__check"
                        role="img"
                    >
                        <Icon name="check" size={14} />
                    </span>
                ) : state.kind === "failed" ? (
                    <span
                        aria-label={words.failed}
                        className="happy-computer-step__failed"
                        role="img"
                    >
                        <Icon name="alert" size={14} />
                    </span>
                ) : state.kind === "joining" ? (
                    <Spinner label={words.joining} size={14} tone="muted" />
                ) : state.kind === "offline" ? (
                    words.offline
                ) : (
                    words.notYet
                )}
            </span>
        </li>
    );
}

/** Which machine the command is for. */
type CommandSystem = "unix" | "windows";

function systems() {
    return [
        { value: "unix", label: t().onboarding.computer.unix },
        { value: "windows", label: "Windows" },
    ] as const;
}

/** What to know about each command, one quiet line under it. */
function systemNote(system: CommandSystem): string {
    const words = t().onboarding.computer;
    return system === "windows" ? words.windowsNote : words.unixNote;
}

/** The command in its field, or what stands in its place while it is made or if it was refused. */
function Command(props: {
    readonly command: CloudOnboardingComputerCommand | undefined;
    readonly system: CommandSystem;
    onCopy?(): void;
}) {
    const { command } = props;
    const words = t().onboarding.computer;
    if (command?.kind === "ready")
        return (
            <SetupCommand
                command={props.system === "windows" ? command.windows : command.unix}
                label={props.system === "windows" ? words.windowsCommand : words.unixCommand}
                {...(props.onCopy ? { onCopy: props.onCopy } : {})}
            />
        );
    return (
        <div
            className="happy-computer-step__command-pending"
            data-tone={command?.kind === "failed" ? "attention" : undefined}
        >
            {command?.kind === "failed" ? (
                command.error
            ) : (
                <Spinner label={words.makingCommand} size={14} tone="muted" />
            )}
        </div>
    );
}

/**
 * Connecting another machine: a few plain lines on how it works, the command
 * to run there, the other ways in as plain choices, and the reader's
 * computers as they join. Every part has its room from the start.
 */
export function CloudOnboardingComputerBody(props: CloudOnboardingComputerBodyProps) {
    if (props.setup === "app") return <ThisComputerAsk {...props} />;
    return <ConnectMachine {...props} />;
}

/**
 * The command setup itself. Which command shows is the reader's own choice,
 * starting from this system's, except on a Mac, whose machine to connect is
 * usually a Linux box: the same command either way.
 */
function ConnectMachine(props: CloudOnboardingComputerBodyProps) {
    const [system, systemSet] = useState<CommandSystem>(
        props.hostOs === "windows" ? "windows" : "unix",
    );
    const setup = props.setup ?? "command";
    const words = t().onboarding.computer;
    return (
        <div
            className="happy-computer-step"
            data-happy-desktop-ui="cloud-onboarding-computer-step"
            data-setup={setup}
        >
            {props.access === "shared" ? (
                <p className="happy-computer-step__intro">
                    {words.introShared({ server: props.serverName })}
                </p>
            ) : (
                <p className="happy-computer-step__intro">
                    {words.introPrivate({ server: props.serverName })}
                </p>
            )}
            <div className="happy-computer-step__command">
                <SegmentedControl
                    aria-label={words.systemLabel}
                    className="happy-computer-step__system"
                    onChange={(value) => systemSet(value as CommandSystem)}
                    segments={[...systems()]}
                    size="compact"
                    value={system}
                />
                <Command
                    command={props.command}
                    system={system}
                    {...(props.onCommandCopy ? { onCopy: props.onCommandCopy } : {})}
                />
                <span className="happy-computer-step__command-note">{systemNote(system)}</span>
            </div>
            <ul className="happy-computer-step__choices">
                <li className="happy-computer-step__choice" data-off="">
                    <span aria-hidden className="happy-computer-step__choice-mark">
                        <Ionicon name="cube-outline" size={14} />
                    </span>
                    <span className="happy-computer-step__choice-text">{words.sandbox}</span>
                    <Tag label={words.comingSoon} />
                </li>
            </ul>
            {props.onLocal ? (
                <span className="happy-computer-step__aside">
                    <Button onClick={props.onLocal} size="small" variant="ghost">
                        {words.useInstead({ os: props.hostOs })}
                    </Button>
                </span>
            ) : null}
            <div className="happy-computer-step__list" data-scrollbar-always="">
                {props.computers.length > 0 ? (
                    <ul className="happy-computer-step__rows">
                        {props.computers.map((row) => (
                            <ComputerRow key={row.id} row={row} />
                        ))}
                    </ul>
                ) : null}
            </div>
        </div>
    );
}

/**
 * The app runs this computer itself: "Use this Mac" right under the title,
 * its spinner the only sign of setting up, and "Advanced" under it. Why it
 * stopped opens in a dialog over the page, whatever the window's size, so the
 * step never grows for it. Closed, the button under the title says "Try
 * again"; the next failure opens it again.
 */
function ThisComputerAsk(props: CloudOnboardingComputerBodyProps) {
    const progress = props.progress ?? { kind: "idle" };
    const [failureClosed, failureClosedSet] = useState(false);
    if (failureClosed && progress.kind !== "failed") failureClosedSet(false);
    const failureClose = () => failureClosedSet(true);
    const words = t().onboarding.computer;
    return (
        <div
            className="happy-computer-step"
            data-happy-desktop-ui="cloud-onboarding-computer-step"
            data-setup="app"
        >
            {props.withoutSandbox ? (
                <p className="happy-computer-step__intro" role="note">
                    <strong>{t().onboarding.chatStep.noSandboxTitle}</strong>{" "}
                    {t().onboarding.chatStep.noSandboxText}
                </p>
            ) : null}
            <Button
                disabled={progress.kind === "connected"}
                loading={progress.kind === "working"}
                onClick={props.onUse}
                size="medium"
                width={232}
            >
                {progress.kind === "failed"
                    ? t().common.action.tryAgain
                    : progress.kind === "connected"
                      ? words.connected
                      : words.use({ os: props.hostOs })}
            </Button>
            <Button onClick={props.onRemote} size="small" variant="ghost">
                {words.advanced}
            </Button>
            {progress.kind === "failed" && !failureClosed ? (
                <ModalOverlay onEscape={failureClose}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={failureClose} variant="ghost">
                                    {t().common.action.close}
                                </Button>
                                <Button onClick={props.onUse} variant="primary">
                                    {t().common.action.tryAgain}
                                </Button>
                            </>
                        }
                        icon="alert"
                        onClose={failureClose}
                        size="small"
                        title={words.setupFailed({ os: props.hostOs })}
                        tone="danger"
                    >
                        <p className="happy-computer-step__failure" role="alert">
                            {progress.reason}
                        </p>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </div>
    );
}
