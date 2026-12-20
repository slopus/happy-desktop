import { t } from "happy-desktop-i18n";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { escapeLayerRegister } from "./escapeLayers";

/** One kind of bullet across every release in range, newest release first. */
export interface SidebarUpdateNotesList {
    /** The head of the list the card shows, already capped by the host. */
    readonly items: readonly string[];
    /** Every distinct bullet of this kind in range; the rest is "+N more". */
    readonly total: number;
}

/** A person the releases in range thank, with links the host has already built. */
export interface SidebarUpdateContributor {
    readonly login: string;
    readonly profileUrl: string;
    readonly avatarUrl: string;
    /** The issues and pull requests the release notes credit them for. */
    readonly references: readonly { readonly label: string; readonly url: string }[];
}

/** Everyone the releases in range thank, newest release first. */
export interface SidebarUpdateContributors {
    readonly items: readonly SidebarUpdateContributor[];
    /** Every distinct person thanked in range. */
    readonly total: number;
}

/**
 * What changed between the installed Happy Agent and the one being offered,
 * as plain data the host has already fetched, merged, and capped.
 */
export type SidebarUpdateNotes = {
    /** The installed version, without a leading `v`. */
    readonly from: string;
    /** The offered version, without a leading `v`. */
    readonly to: string;
    /** Releases after `from` up to and including `to`. */
    readonly releaseCount: number;
    readonly changelogUrl: string;
} & (
    | {
          readonly kind: "list";
          readonly features: SidebarUpdateNotesList;
          readonly fixes: SidebarUpdateNotesList;
          /** Absent when no release in range thanks anyone. */
          readonly contributors?: SidebarUpdateContributors;
      }
    /** Too many releases to list: the card points at the changelog instead. */
    | { readonly kind: "overflow" }
);

export interface SidebarUpdateActionProps {
    /** Operation the host needs for this update source once it is ready. */
    action: "refresh" | "restart" | "install";
    /** Opens the panel on the first render, for blueprint fixtures and tests. */
    defaultOpen?: boolean;
    /** Opens the notes' contributors on the first render, for blueprint fixtures and tests. */
    defaultContributorsOpen?: boolean;
    /** Detail shown while the update is arriving, such as download progress. */
    detail?: string;
    /**
     * What is new in this version, shown above the panel in the same card.
     * Happy Agent updates only; absent when no notes could be read.
     */
    notes?: SidebarUpdateNotes;
    /** Applies the ready update through the operation named by `action`. */
    onAction?: () => void;
    status: "available" | "downloading" | "downloaded";
    /**
     * Which of the two things that can update this one is. It names the subject
     * — a version alone does not say what it is a version of — and it decides
     * what the panel promises about work in flight, which is the only question
     * anyone actually has before pressing the button.
     */
    subject: "application" | "happyAgent";
    /** Human-readable identity of the incoming version or build. */
    version?: string;
}

/** How long the notes take to fold away once Install is pressed; matches sidebar.css. */
const NOTES_COLLAPSE_MS = 240;

function versionLabel(version: string | undefined): string {
    if (!version) return t().shell.update.newVersion;
    return /^\d/u.test(version) ? `v${version}` : version;
}

/**
 * What survives the update. The answer is "everything" either way, so it is one
 * short line: the reader is deciding whether to press a button, and what is new
 * already sits above it. Only the reason differs — Happy's own update takes the window
 * away while the agents carry on without it, and an agent's update hands its
 * running sessions over rather than dropping them.
 */
function assurance(subject: SidebarUpdateActionProps["subject"]): string {
    return subject === "happyAgent"
        ? t().shell.update.agentsKeepRunning
        : t().shell.update.agentsKeepWorking;
}

/**
 * SidebarUpdateAction — the standing sign that an update is ready to apply. The
 * footer keeps one 28px slot for it: a filled orange arrow-up-circle, the only
 * colour in a row of neutral ghost controls, so news is legible at a glance
 * without being read. The version, its state, and the action that applies it
 * live in the panel it opens above itself. Downloads stay in Settings until ready.
 *
 * A sentence in the footer was the wrong size for this: "Install · Happy Agent
 * v0.3.10" is either truncated or wider than the navigation it sits under, and
 * it spends the row on text nobody reads twice. The mark is either there or it
 * is not; the words appear when the reader asks for them.
 *
 * A Happy Agent update may carry notes: the bullets of every release since the
 * installed one, stacked above the panel inside the same card. They fold away
 * when Install is pressed, leaving the panel at its plain size.
 */
export function SidebarUpdateAction(props: SidebarUpdateActionProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    const [applying, setApplying] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const notes = props.subject === "happyAgent" ? props.notes : undefined;
    const version = versionLabel(props.version);
    // The name comes first wherever there is one, because "Install · v0.4.2" in
    // a corner of the window does not say what is being installed. Happy's own
    // update is the exception: the window it is named after is the thing the
    // reader is looking at.
    const words = t().shell.update;
    const subject = props.subject === "happyAgent" ? words.happyAgent({ version }) : version;
    const action = props.action;
    const actionLabel = words.action({ action });
    const ready = props.status === "downloaded" && props.onAction !== undefined;
    const state =
        props.status === "downloaded"
            ? words.readyTo({ action })
            : props.status === "downloading"
              ? (props.detail ?? words.downloading)
              : words.available;
    const subjectState = words.subjectState({ subject, state });
    // The trigger is a glyph, so its own name has to carry everything the row
    // used to say out loud.
    const triggerLabel = ready ? words.actionNamed({ action, subject }) : subjectState;

    // eslint-disable-next-line happy-react/no-layout-effect -- an open popover owns a document-level outside-pointer listener and an Escape layer that are attached after commit and completely removed when it closes
    useLayoutEffect(() => {
        if (!open || props.status !== "downloaded") return;
        const closeOnOutsidePointer = (event: PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("pointerdown", closeOnOutsidePointer, true);
        const escape = root.current
            ? escapeLayerRegister(root.current, "menu", () => setOpen(false))
            : undefined;
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
            escape?.();
        };
    }, [open, props.status]);

    if (props.status !== "downloaded") return null;

    return (
        <div
            className="happy-sidebar-update"
            data-happy-desktop-ui="sidebar-update-action"
            data-open={open ? "" : undefined}
            data-status={props.status}
            ref={root}
        >
            <button
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label={triggerLabel}
                className="happy-sidebar-update__trigger"
                data-happy-desktop-ui="sidebar-update-action-trigger"
                onClick={() => setOpen((current) => !current)}
                title={triggerLabel}
                type="button"
            >
                <Ionicon name="arrow-up-circle" size={20} />
            </button>
            {/* The mark says only that there is news; the words that changed are
                spoken here, where a state change is announced whether or not the
                panel is open. */}
            <span aria-live="polite" className="happy-visually-hidden" role="status">
                {subjectState}
            </span>
            {open ? (
                <div
                    aria-label={words.update}
                    className="happy-sidebar-update__panel"
                    data-happy-desktop-ui="sidebar-update-action-panel"
                    role="dialog"
                >
                    {notes ? (
                        <UpdateNotes
                            applying={applying}
                            contributorsOpen={props.defaultContributorsOpen ?? false}
                            notes={notes}
                        />
                    ) : null}
                    <div className="happy-sidebar-update__main">
                        <span className="happy-sidebar-update__copy">
                            <span
                                className="happy-sidebar-update__eyebrow"
                                data-happy-desktop-ui="sidebar-update-action-eyebrow"
                            >
                                {words.update}
                            </span>
                            <span
                                className="happy-sidebar-update__subject"
                                data-happy-desktop-ui="sidebar-update-action-subject"
                                title={subject}
                            >
                                {subject}
                            </span>
                            <span
                                className="happy-sidebar-update__state"
                                data-happy-desktop-ui="sidebar-update-action-state"
                            >
                                {state}
                            </span>
                        </span>
                        <span
                            className="happy-sidebar-update__assurance"
                            data-happy-desktop-ui="sidebar-update-action-assurance"
                        >
                            {assurance(props.subject)}
                        </span>
                        {ready ? (
                            <Button
                                className="happy-sidebar-update__apply"
                                disabled={applying}
                                fullWidth
                                onClick={() => {
                                    // The notes fold away first, so the card is back
                                    // to its plain size by the time the update takes
                                    // the slot over.
                                    if (notes && !motionReduced()) {
                                        const section = root.current?.querySelector<HTMLElement>(
                                            ".happy-sidebar-update__notes",
                                        );
                                        if (section) {
                                            section.style.setProperty(
                                                "--notes-height",
                                                `${section.getBoundingClientRect().height}px`,
                                            );
                                            // Commit the measured start before collapsing to zero.
                                            section.getBoundingClientRect();
                                        }
                                        setApplying(true);
                                        setTimeout(() => {
                                            setApplying(false);
                                            setOpen(false);
                                            props.onAction?.();
                                        }, NOTES_COLLAPSE_MS);
                                        return;
                                    }
                                    setOpen(false);
                                    props.onAction?.();
                                }}
                                size="small"
                                variant="primary"
                            >
                                {applying ? words.applying({ action }) : actionLabel}
                            </Button>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function motionReduced(): boolean {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The notes above the panel. Features and Fixes share one list slot behind two
 * tabs, Features first. When one kind is empty there is nothing to switch to, so
 * the other is named as a plain label instead of a lone tab.
 */
function UpdateNotes(props: {
    readonly applying: boolean;
    readonly contributorsOpen: boolean;
    readonly notes: SidebarUpdateNotes;
}) {
    const { notes } = props;
    const [tab, setTab] = useState<"features" | "fixes">(
        notes.kind === "list" && notes.features.total === 0 ? "fixes" : "features",
    );
    const selectedTab =
        notes.kind === "list" && notes[tab].total === 0
            ? tab === "features"
                ? "fixes"
                : "features"
            : tab;
    const range = `${notes.from} → ${notes.to}`;
    return (
        <div
            className="happy-sidebar-update__notes"
            data-applying={props.applying ? "" : undefined}
            data-happy-desktop-ui="sidebar-update-action-notes"
        >
            <div className="happy-sidebar-update__notes-clip">
                <div className="happy-sidebar-update__notes-body">
                    <div className="happy-sidebar-update__notes-head">
                        <span className="happy-sidebar-update__eyebrow">
                            {t().shell.update.whatsNew}
                        </span>
                        {notes.kind === "list" ? (
                            notes.features.total > 0 && notes.fixes.total > 0 ? (
                                <span
                                    aria-label={t().shell.update.kindOfChange}
                                    className="happy-sidebar-update__tabs"
                                    role="tablist"
                                >
                                    <NotesTab
                                        count={notes.features.total}
                                        label={t().shell.update.features}
                                        onSelect={() => setTab("features")}
                                        selected={selectedTab === "features"}
                                    />
                                    <NotesTab
                                        count={notes.fixes.total}
                                        label={t().shell.update.fixes}
                                        onSelect={() => setTab("fixes")}
                                        selected={selectedTab === "fixes"}
                                    />
                                </span>
                            ) : (
                                <span className="happy-sidebar-update__kind">
                                    {selectedTab === "features"
                                        ? t().shell.update.features
                                        : t().shell.update.fixes}
                                    <span className="happy-sidebar-update__tab-count">
                                        {notes[selectedTab].total}
                                    </span>
                                </span>
                            )
                        ) : null}
                    </div>
                    <span className="happy-sidebar-update__notes-meta" title={range}>
                        {range}
                    </span>
                    {notes.kind === "list" ? (
                        <>
                            <NotesList
                                changelogUrl={notes.changelogUrl}
                                list={notes[selectedTab]}
                            />
                            {notes.contributors ? (
                                <NotesContributors
                                    contributors={notes.contributors}
                                    defaultOpen={props.contributorsOpen}
                                />
                            ) : null}
                        </>
                    ) : (
                        <div className="happy-sidebar-update__notes-overflow">
                            <span className="happy-sidebar-update__notes-headline">
                                {t().shell.update.shippedATon}
                            </span>
                            <span className="happy-sidebar-update__notes-line">
                                {t().shell.update.tooMuch({ count: notes.releaseCount })}
                            </span>
                            <span className="happy-sidebar-update__notes-line">
                                <a
                                    className="happy-sidebar-update__notes-link"
                                    href={notes.changelogUrl}
                                    rel="noreferrer"
                                    target="_blank"
                                >
                                    {t().shell.update.readChangelog}
                                </a>
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/** How many faces the closed row stacks before the count says the rest. */
const CONTRIBUTOR_FACES = 4;

/**
 * The people whose reports or changes went into the update. Closed, it is one
 * quiet row of stacked faces and a count, so it never competes with the notes;
 * opened, it lists each person with what they are credited for, every name and
 * reference a link to GitHub. Like the notes, it exists only while the update
 * panel is open, so avatars are asked of GitHub only when someone looks.
 */
function NotesContributors(props: {
    readonly contributors: SidebarUpdateContributors;
    readonly defaultOpen: boolean;
}) {
    const { contributors } = props;
    const [open, setOpen] = useState(props.defaultOpen);
    const rest = contributors.total - contributors.items.length;
    return (
        <div
            className="happy-sidebar-update__contributors"
            data-happy-desktop-ui="sidebar-update-action-contributors"
            data-open={open ? "" : undefined}
        >
            <button
                aria-expanded={open}
                className="happy-sidebar-update__contributors-toggle"
                onClick={() => setOpen((current) => !current)}
                type="button"
            >
                <span aria-hidden className="happy-sidebar-update__contributors-faces">
                    {contributors.items.slice(0, CONTRIBUTOR_FACES).map((person) => (
                        <img
                            alt=""
                            className="happy-sidebar-update__contributors-face"
                            height={16}
                            key={person.login}
                            src={person.avatarUrl}
                            width={16}
                        />
                    ))}
                </span>
                <span className="happy-sidebar-update__contributors-label">
                    {t().shell.update.contributors}
                </span>
                <span className="happy-sidebar-update__tab-count">{contributors.total}</span>
                <span aria-hidden className="happy-sidebar-update__contributors-chevron">
                    <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />
                </span>
            </button>
            {open ? (
                <div className="happy-sidebar-update__contributors-body">
                    <span className="happy-sidebar-update__notes-line">
                        {t().shell.update.thanks}
                    </span>
                    <ul className="happy-sidebar-update__contributors-list">
                        {contributors.items.map((person) => (
                            <li className="happy-sidebar-update__contributor" key={person.login}>
                                <img
                                    alt=""
                                    className="happy-sidebar-update__contributor-avatar"
                                    height={16}
                                    src={person.avatarUrl}
                                    width={16}
                                />
                                <a
                                    className="happy-sidebar-update__notes-link happy-sidebar-update__contributor-name"
                                    href={person.profileUrl}
                                    rel="noreferrer"
                                    target="_blank"
                                    title={`@${person.login}`}
                                >
                                    {`@${person.login}`}
                                </a>
                                <span className="happy-sidebar-update__contributor-references">
                                    {person.references.map((reference) => (
                                        <a
                                            className="happy-sidebar-update__contributor-reference"
                                            href={reference.url}
                                            key={reference.url}
                                            rel="noreferrer"
                                            target="_blank"
                                        >
                                            {reference.label}
                                        </a>
                                    ))}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {rest > 0 ? (
                        <span className="happy-sidebar-update__notes-line">
                            {t().shell.sectionTail.more({ count: rest })}
                        </span>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

function NotesTab(props: {
    readonly count: number;
    readonly label: string;
    readonly onSelect: () => void;
    readonly selected: boolean;
}) {
    return (
        <button
            aria-selected={props.selected}
            className="happy-sidebar-update__tab"
            onClick={props.onSelect}
            role="tab"
            type="button"
        >
            {props.label}
            <span className="happy-sidebar-update__tab-count">{props.count}</span>
        </button>
    );
}

function NotesList(props: {
    readonly changelogUrl: string;
    readonly list: SidebarUpdateNotesList;
}) {
    const rest = props.list.total - props.list.items.length;
    return (
        <>
            <ul className="happy-sidebar-update__notes-list" role="tabpanel">
                {props.list.items.map((item) => (
                    <li className="happy-sidebar-update__notes-item" key={item} title={item}>
                        {item}
                    </li>
                ))}
            </ul>
            {rest > 0 ? (
                <span className="happy-sidebar-update__notes-line">
                    {t().shell.update.moreDot({ count: rest })}
                    <a
                        className="happy-sidebar-update__notes-link"
                        href={props.changelogUrl}
                        rel="noreferrer"
                        target="_blank"
                    >
                        {t().shell.update.changelog}
                    </a>
                </span>
            ) : null}
        </>
    );
}
