import { t } from "happy-desktop-i18n";
import type { CSSProperties } from "react";
import { Banner } from "./Banner";
import { HomeCards, type HomeCardsProps } from "./HomeCards";
import { LottieScene } from "./LottieScene";
import { NewTabPicker, type NewTabKind, type NewTabPickerProps } from "./NewTabPicker";
import { SegmentedControl } from "./SegmentedControl";
import { taskSelfDestructChoices, type TaskSelfDestructChoice } from "./taskSelfDestruct";
import magicWandStill from "./assets/animations/stills/magic-wand-start.webp?inline";

/**
 * Whether the new thread is private, and its timer, where the server makes
 * private tasks. The Shared | Private choice itself stands in the header.
 */
export type HappyAgentCreateTaskPrivacy = {
    private: boolean;
    /** The timer chosen for it; absent, none of them is drawn as chosen. */
    selfDestruct?: TaskSelfDestructChoice;
    onSelfDestructChange: (choice: TaskSelfDestructChoice) => void;
    /** Why neither can be changed right now, such as the Happy Agent being away. */
    disabled?: boolean;
};

export type HappyAgentCreateTaskPageProps = {
    /**
     * What the task is for. A bug report is the same task, headed by the crow
     * and a word about why reports matter. Defaults to an ordinary task.
     */
    purpose?: "task" | "bugReport";
    /**
     * The task is made on Happy Cloud, where the code it reaches is in
     * repositories; on a Happy Agent it is in projects, which are folders.
     */
    happyCloud?: boolean;
    /** A refused creation, stated here rather than thrown away. */
    error?: string;
    /** Why the task cannot currently be made on its Happy Agent. */
    submitDisabledReason?: string;
    /**
     * Offered where the server makes private tasks: while Private is chosen,
     * the private lede and the self-destruct timer under it. Absent, the page
     * is a shared thread's and has no timer.
     */
    privacy?: HappyAgentCreateTaskPrivacy;
    /**
     * The server's home cards, under the header, where the server keeps them.
     * Given at all, the page holds a region for them below its header from
     * the start, as tall as the space above it, so the header stands where it
     * would without them and nothing moves when they arrive or the list opens.
     */
    homeCards?: HomeCardsProps;
    /**
     * Makes the page a New Tab: under the title, the choice of Thread, Channel
     * or DM and the slot under it (`NewTabPicker`). The scene gives its room
     * to them, the title and lede follow the choice, and the Thread slot holds,
     * under the places to go, a private thread's timer or the home cards, whose
     * open list scrolls inside it. Every choice keeps the slot's size, so
     * switching moves nothing. `error` and
     * `submitDisabledReason` are the composer's to say on a New Tab.
     */
    newTab?: Omit<NewTabPickerProps, "threadExtra">;
    /**
     * What was asked of the page is on its way, such as its first message or a
     * project. It stands as it is until then, and takes no other press.
     */
    waiting?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-287 HappyAgentCreateTaskPage — what a task is, standing in the body of the
 * conversation it is about to become.
 *
 * It is reached from the "+" on the sidebar's Tasks heading and rendered as
 * the empty content of a conversation view whose composer is the task's own:
 * the first message is written down there, and sending it is the one way the
 * task is made. Nothing is decided up here — the host names the task from that
 * first message — so this panel is only the magic wand (a piece of work
 * about to begin), the title, and a sentence about what a task is for. Under
 * them, why the task cannot be made right now, or why it was not.
 *
 * A bug report is a task with its own draft, so the same panel heads it: the
 * crow in place of the magic wand, and a word on why reports matter.
 *
 * Where the server makes private tasks, the Shared | Private choice stands in
 * the header, Shared by default. With Private, the hear-no-evil monkey
 * takes the wand's place and plays once, the page says what private means,
 * and the self-destruct timer shows under it. Its row is held either way, so
 * the title does not move when the mode changes.
 *
 * Props only, and every state is directly renderable: fresh, one the machine
 * refused, one whose Happy Agent is away, a bug report, and a private thread.
 */
function purposes(happyCloud = false) {
    const words = t().shell.createTask;
    return {
        task: {
            scene: "magic-wand",
            motion: { play: "on-hover", rest: "start", still: magicWandStill },
            replayLabel: words.taskReplay,
            title: words.taskTitle,
            lede: happyCloud ? words.taskLedeRepositories : words.taskLede,
        },
        bugReport: {
            scene: "crow-eating-worm",
            motion: {},
            replayLabel: words.bugReplay,
            title: words.bugTitle,
            lede: words.bugLede,
        },
        private: {
            scene: "monkey-hear-no-evil",
            motion: {},
            replayLabel: words.privateReplay,
            title: words.privateTitle,
            lede: words.privateLede,
        },
    } as const;
}

/** A New Tab's heading for each kind; every lede is held to two lines' room. */
function newTabHeadings(): Record<Exclude<NewTabKind, "thread">, { title: string; lede: string }> {
    const words = t().shell.newTabHeadings;
    return {
        channel: { title: words.channelTitle, lede: words.channelLede },
        dm: { title: words.dmTitle, lede: words.dmLede },
    };
}

export function HappyAgentCreateTaskPage(props: HappyAgentCreateTaskPageProps) {
    if (props.newTab) return <NewTabPage {...props} newTab={props.newTab} />;
    const privacy = props.privacy;
    const purpose = purposes(props.happyCloud)[
        props.purpose === "bugReport" ? "bugReport" : privacy?.private === true ? "private" : "task"
    ];
    return (
        <div
            className={["happy-agent-create-task", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-create-task"
            data-home-cards={props.homeCards ? "" : undefined}
            inert={props.waiting === true}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.homeCards ? (
                <span aria-hidden="true" className="happy-agent-create-task__spacer" />
            ) : null}
            <header
                className="happy-agent-create-task__header"
                data-happy-desktop-ui="happy-agent-create-task-header"
            >
                <span
                    className="happy-agent-create-task__stage"
                    data-happy-desktop-ui="happy-agent-create-task-stage"
                >
                    {/* The magic wand is still on its first frame until a
                        pointer enters it: one whole play each time, then back
                        to that frame. The crow plays once as the bug report
                        opens, then replays on click. The monkey is a scene of
                        its own, so choosing Private plays it once. */}
                    <LottieScene
                        key={purpose.scene}
                        name={purpose.scene}
                        {...purpose.motion}
                        replayLabel={purpose.replayLabel}
                        size={80}
                    />
                </span>
                <h1
                    className="happy-agent-create-task__title"
                    data-happy-desktop-ui="happy-agent-create-task-title"
                >
                    {purpose.title}
                </h1>
                <p
                    className="happy-agent-create-task__lede"
                    data-happy-desktop-ui="happy-agent-create-task-lede"
                >
                    {purpose.lede}
                </p>
            </header>
            {privacy ? (
                // Held while the thread is shared, unseen and out of reach, so the
                // column keeps its height and nothing above it moves.
                <div
                    aria-hidden={!privacy.private}
                    className="happy-agent-create-task__timer"
                    data-happy-desktop-ui="happy-agent-create-task-timer"
                    data-shown={privacy.private ? "" : undefined}
                    inert={!privacy.private}
                >
                    <span className="happy-agent-create-task__timer-label">
                        {t().shell.privateTask.deleteAfter}
                    </span>
                    <SegmentedControl
                        aria-label={t().shell.privateTask.deleteAfter}
                        {...(privacy.disabled ? { disabled: true } : {})}
                        onChange={(value) =>
                            privacy.onSelfDestructChange(value as TaskSelfDestructChoice)
                        }
                        segments={taskSelfDestructChoices().map((choice) => ({
                            value: choice.value,
                            label: choice.label,
                        }))}
                        size="small"
                        value={privacy.selfDestruct ?? ""}
                    />
                </div>
            ) : null}
            {props.submitDisabledReason || props.error ? (
                <div
                    className="happy-agent-create-task__status"
                    data-happy-desktop-ui="happy-agent-create-task-status"
                >
                    {props.submitDisabledReason ? (
                        <p
                            className="happy-agent-create-task__reason"
                            data-happy-desktop-ui="happy-agent-create-task-reason"
                        >
                            {props.submitDisabledReason}
                        </p>
                    ) : null}
                    {props.error ? <Banner tone="danger">{props.error}</Banner> : null}
                </div>
            ) : null}
            {props.homeCards ? (
                <div
                    className="happy-agent-create-task__home-cards"
                    data-happy-desktop-ui="happy-agent-create-task-home-cards"
                >
                    <HomeCards {...props.homeCards} />
                </div>
            ) : null}
        </div>
    );
}

/**
 * The page as a New Tab: the title and lede for the chosen kind over the
 * picker, centred between two equal spaces. Nothing here is the scene: its
 * 88px are the picker's, so the page fits the window it always did.
 */
function NewTabPage(
    props: HappyAgentCreateTaskPageProps & {
        newTab: NonNullable<HappyAgentCreateTaskPageProps["newTab"]>;
    },
) {
    const privacy = props.privacy;
    const kind = props.newTab.kind;
    const heading =
        kind === "thread"
            ? purposes(props.happyCloud)[privacy?.private === true ? "private" : "task"]
            : newTabHeadings()[kind];
    const timer = privacy ? (
        // Held while the thread is shared, unseen and out of reach, so the
        // slot's content never shifts when the mode changes.
        <div
            aria-hidden={!privacy.private}
            className="happy-agent-create-task__timer"
            data-happy-desktop-ui="happy-agent-create-task-timer"
            data-shown={privacy.private ? "" : undefined}
            inert={!privacy.private}
        >
            <span className="happy-agent-create-task__timer-label">
                {t().shell.privateTask.deleteAfter}
            </span>
            <SegmentedControl
                aria-label={t().shell.privateTask.deleteAfter}
                {...(privacy.disabled ? { disabled: true } : {})}
                onChange={(value) => privacy.onSelfDestructChange(value as TaskSelfDestructChoice)}
                segments={taskSelfDestructChoices().map((choice) => ({
                    value: choice.value,
                    label: choice.label,
                }))}
                size="small"
                value={privacy.selfDestruct ?? ""}
            />
        </div>
    ) : undefined;
    return (
        <div
            className={["happy-agent-create-task", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-create-task"
            data-new-tab=""
            inert={props.waiting === true}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <span aria-hidden="true" className="happy-agent-create-task__spacer" />
            <header
                className="happy-agent-create-task__header"
                data-happy-desktop-ui="happy-agent-create-task-header"
            >
                <h1
                    className="happy-agent-create-task__title"
                    data-happy-desktop-ui="happy-agent-create-task-title"
                >
                    {heading.title}
                </h1>
                {props.newTab.createError === undefined ? (
                    <p
                        className="happy-agent-create-task__lede"
                        data-happy-desktop-ui="happy-agent-create-task-lede"
                    >
                        {heading.lede}
                    </p>
                ) : (
                    // In the room every lede is given, so saying it moves nothing.
                    <p
                        className="happy-agent-create-task__lede"
                        data-error=""
                        data-happy-desktop-ui="happy-agent-create-task-lede"
                        role="alert"
                        title={props.newTab.createError}
                    >
                        {props.newTab.createError}
                    </p>
                )}
            </header>
            <NewTabPicker
                {...props.newTab}
                threadExtra={
                    timer ??
                    (props.homeCards ? (
                        <div
                            className="happy-agent-create-task__home-cards"
                            data-happy-desktop-ui="happy-agent-create-task-home-cards"
                        >
                            <HomeCards {...props.homeCards} />
                        </div>
                    ) : undefined)
                }
            />
            <span aria-hidden="true" className="happy-agent-create-task__spacer" />
        </div>
    );
}
