import type { CSSProperties } from "react";
import type { HappyAgentTaskCreateTemplate } from "happy-desktop-state";
import { Banner } from "./Banner";
import { ChoiceTiles, type ChoiceTile } from "./ChoiceTiles";
import { LottieScene } from "./LottieScene";
import magicWandStill from "./assets/animations/stills/magic-wand-start.webp?inline";

export type HappyAgentCreateTaskPageProps = {
    /**
     * What the task is for. A bug report is the same task, headed by the crow
     * and a word about why reports matter. Defaults to an ordinary task.
     */
    purpose?: "task" | "bugReport";
    /**
     * What an ordinary task starts from. With `onTemplateChange`, the title
     * reads "Create a" over a tile for each template; a bug report has none.
     */
    template?: HappyAgentTaskCreateTemplate;
    onTemplateChange?: (template: HappyAgentTaskCreateTemplate) => void;
    /** A refused creation, stated here rather than thrown away. */
    error?: string;
    /** Why the task cannot currently be made on its Happy Agent. */
    submitDisabledReason?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-287 HappyAgentCreateTaskPage — what a task is, standing in the body of the
 * conversation it is about to become.
 *
 * It is reached from the sidebar's New row and rendered as the empty content
 * of a conversation view whose composer is the task's own: the first message
 * is written down there, and sending it is the one way the task is made. The
 * host names the task from that first message, so the one thing decided up
 * here is what the task starts from: "Create a" over a tile for each
 * template, and under them a sentence about the one chosen. A template is only
 * words put ahead of the first message, which the composer shows as a quote.
 * Under all of it, why the task cannot be made right now, or why it was not.
 *
 * A bug report is a task with its own draft, so the same panel heads it: the
 * crow in place of the magic wand, and a word on why reports matter.
 *
 * Props only, and every state is directly renderable: fresh, one the machine
 * refused, one whose Happy Agent is away, and a bug report.
 */
const TEMPLATE_TILES: readonly ChoiceTile<HappyAgentTaskCreateTemplate>[] = [
    { value: "task", label: "Task", icon: "tasks" },
    { value: "document", label: "Document", icon: "doc" },
];

/** The sentence under the tiles, for the template chosen. */
const TEMPLATE_LEDES: Readonly<Record<HappyAgentTaskCreateTemplate, string>> = {
    task: "A task is one piece of work, big or small. It can reach across several projects and hand parts off to subtasks.",
    document:
        "A document is a page you and an agent write together. Say what it is for, and the agent starts it and opens it here as it writes.",
};

const PURPOSES = {
    task: {
        scene: "magic-wand",
        motion: { play: "on-hover", rest: "start", still: magicWandStill },
        replayLabel: "Play the magic wand",
        title: "Create a new thread",
        lede: "A task is one piece of work, big or small. It can reach across several projects and hand parts off to subtasks.",
    },
    bugReport: {
        scene: "crow-eating-worm",
        motion: {},
        replayLabel: "Play the crow again",
        title: "Create a bug report",
        lede: "Your report helps us reproduce what is different about your setup. Happy is young and changing fast, so bugs come before features.",
    },
} as const;

export function HappyAgentCreateTaskPage(props: HappyAgentCreateTaskPageProps) {
    const purpose = PURPOSES[props.purpose ?? "task"];
    const onTemplateChange = props.purpose === "bugReport" ? undefined : props.onTemplateChange;
    const template = props.template ?? "task";
    return (
        <div
            className={["happy-agent-create-task", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-create-task"
            data-testid={props["data-testid"]}
            style={props.style}
        >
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
                        opens, then replays on click. */}
                    <LottieScene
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
                    {onTemplateChange ? "Create a" : purpose.title}
                </h1>
                {onTemplateChange ? (
                    <ChoiceTiles
                        aria-label="What to create"
                        className="happy-agent-create-task__templates"
                        onChange={onTemplateChange}
                        tiles={TEMPLATE_TILES}
                        value={template}
                    />
                ) : null}
                <p
                    className="happy-agent-create-task__lede"
                    data-happy-desktop-ui="happy-agent-create-task-lede"
                >
                    {onTemplateChange ? TEMPLATE_LEDES[template] : purpose.lede}
                </p>
            </header>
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
        </div>
    );
}
