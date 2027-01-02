import type { ComposerSnapshot } from "happy-desktop-state";
import { useState, type ReactNode } from "react";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { HappyAgentCreateTaskPage } from "../../src/HappyAgentCreateTaskPage";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import {
    NewTabComposerTarget,
    NewTabPicker,
    type NewTabCreate,
    type NewTabFinderProps,
    type NewTabFinderRow,
    type NewTabGoTo,
    type NewTabKind,
    type NewTabPickerProps,
} from "../../src/NewTabPicker";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { happyAgentMenus } from "./happyAgentChatFixtures";
import { HOME_CARDS } from "./homeCardsFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-415";

const noop = () => undefined;

const GO_TO: readonly NewTabGoTo[] = [
    {
        id: "spaces",
        animation: "magic-wand",
        label: "Spaces",
        detail: "Build and open apps",
        icon: "space",
        onOpen: noop,
    },
    {
        id: "plugins",
        animation: "sparkles",
        label: "Plugins",
        detail: "Add tools and skills",
        icon: "plugin",
        onOpen: noop,
    },
    {
        id: "automations",
        animation: "owl",
        label: "Automations",
        detail: "Run on a schedule",
        icon: "zap",
        onOpen: noop,
    },
    {
        id: "widgets",
        animation: "tickets",
        label: "Widgets",
        detail: "Glance at live info",
        icon: "widget",
        onOpen: noop,
    },
    {
        id: "artifacts",
        animation: "cloud-variation",
        label: "Artifacts",
        detail: "Docs, pages and files",
        icon: "doc",
        onOpen: noop,
    },
    {
        id: "activity",
        animation: "llama",
        label: "Activity",
        detail: "What your agents are doing",
        icon: "feed",
        onOpen: noop,
    },
];

const PROJECT: NewTabCreate = {
    id: "project",
    animation: "alien-monster",
    label: "Project",
    detail: "Work as a team",
    onCreate: noop,
};

const CREATE: readonly NewTabCreate[] = [
    {
        id: "document",
        animation: "memo",
        label: "Document",
        detail: "Write together",
        onCreate: noop,
    },
    {
        id: "todo-list",
        animation: "checkmark",
        label: "Todo list",
        detail: "Tick off together",
        onCreate: noop,
    },
];

/** Made-up kinds, to see the group with one more than a row holds and with three rows of them. */
const CREATE_MORE: readonly NewTabCreate[] = [
    ...CREATE,
    { ...CREATE[0]!, id: "made-up-3", animation: "owl", label: "Third kind", detail: "Made up" },
    { ...CREATE[0]!, id: "made-up-4", animation: "tickets", label: "Fourth kind" },
    { ...CREATE[0]!, id: "made-up-5", animation: "llama", label: "A kind with a long name" },
    { ...CREATE[0]!, id: "made-up-6", animation: "sparkles", label: "Sixth kind" },
    { ...CREATE[0]!, id: "made-up-7", animation: "magic-wand", label: "Seventh kind" },
    { ...CREATE[0]!, id: "made-up-8", animation: "cloud-variation", label: "Eighth kind" },
];

const CHANNELS: readonly NewTabFinderRow[] = [
    {
        id: "releases",
        label: "#releases",
        detail: "Desktop and mobile builds",
        icon: "hash",
        unread: 3,
    },
    { id: "support", label: "#support", detail: "Customer questions", icon: "hash" },
    { id: "cluster-ops", label: "#cluster-ops", icon: "hash", unread: 12, mentioned: true },
    { id: "design-reviews", label: "#design-reviews", detail: "Fridays at 11", icon: "hash" },
    { id: "general", label: "#general", icon: "hash" },
];

const PEOPLE: readonly NewTabFinderRow[] = [
    { id: "kirill", label: "Kirill", avatar: { initials: "K", seed: "kirill" }, unread: 1 },
    { id: "kirill-anna", label: "Kirill, Anna", avatar: { initials: "KA", seed: "kirill-anna" } },
    { id: "steve", label: "Steve", avatar: { initials: "S", seed: "steve" } },
    { id: "anna", label: "Anna", avatar: { initials: "A", seed: "anna" } },
];

function channelFinder(query: string, selectedId?: string): NewTabFinderProps {
    const typed = query.trim().toLowerCase();
    const rows = typed ? CHANNELS.filter((row) => row.label.includes(typed)) : CHANNELS;
    const exact = rows.some((row) => row.label === `#${typed}`);
    return {
        query,
        onQueryChange: noop,
        placeholder: "Find a channel or type a new name…",
        action: typed
            ? exact
                ? undefined
                : { label: `Create #${typed}`, icon: "plus", onSelect: noop }
            : { label: "New channel", icon: "plus", onSelect: noop },
        ...(typed ? {} : { heading: "Recent" }),
        rows,
        ...(selectedId ? { selectedId } : {}),
        onRowSelect: noop,
        empty: "You aren’t in any channels yet.",
    };
}

function dmFinder(query: string, selectedId?: string): NewTabFinderProps {
    const typed = query.trim().toLowerCase();
    return {
        query,
        onQueryChange: noop,
        placeholder: "Find a person…",
        ...(typed ? {} : { heading: "Recent" }),
        rows: typed ? PEOPLE.filter((row) => row.label.toLowerCase().includes(typed)) : PEOPLE,
        ...(selectedId ? { selectedId } : {}),
        onRowSelect: noop,
        empty: "No one matches.",
    };
}

function composerWith(text: string): ComposerSnapshot {
    return {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        scopeId: "new-tab",
        submission: { status: "idle" },
        text,
    };
}

type Target = { readonly value?: string; readonly isNew?: boolean };

/**
 * The New Tab as the app shows it: a draft thread's empty content over its
 * composer. On Channel and DM the footer names where the message goes and the
 * model picker steps aside; the composer keeps its box either way.
 */
function newTabScreen(
    picker: Omit<NewTabPickerProps, "threadExtra">,
    target: Target,
    homeCards = true,
    /** What was asked of it is on its way: its first message, or a project. */
    waiting?: "message" | "project",
) {
    const thread = picker.kind === "thread";
    return (
        <ConversationView
            dock={
                <ConversationDock
                    composer={
                        waiting === undefined
                            ? composerWith("")
                            : {
                                  ...composerWith("Plan the launch with the team"),
                                  ...(waiting === "message"
                                      ? {
                                            submission: {
                                                status: "pending" as const,
                                                revision: 0,
                                                held: {
                                                    text: "Plan the launch with the team",
                                                    attachmentIds: [],
                                                },
                                            },
                                        }
                                      : {}),
                              }
                    }
                    {...(thread
                        ? {
                              composerControls: (
                                  <ComposerModelControl
                                      {...happyAgentComposerModelControlProps(happyAgentMenus, {
                                          onEffortChange: noop,
                                          onModelChange: noop,
                                      })}
                                  />
                              ),
                          }
                        : {})}
                    composerFooterControl={
                        thread ? (
                            <ComposerFooterBar
                                leading={
                                    <HappyAgentSessionControls
                                        fields={["permission", "tier"]}
                                        menuPlacement="above"
                                        variant="ghost"
                                        menus={happyAgentMenus}
                                        onEffortChange={noop}
                                        onModelChange={noop}
                                        onPermissionModeChange={noop}
                                        onServiceTierChange={noop}
                                    />
                                }
                                note="Sending creates the task"
                            />
                        ) : (
                            <ComposerFooterBar
                                leading={
                                    <NewTabComposerTarget
                                        label={picker.kind === "channel" ? "In" : "To"}
                                        placeholder={
                                            picker.kind === "channel"
                                                ? "Pick a channel above"
                                                : "Pick someone above"
                                        }
                                        {...(target.value === undefined
                                            ? {}
                                            : { value: target.value, onClear: noop })}
                                        {...(target.isNew ? { isNew: true } : {})}
                                    />
                                }
                                {...(target.isNew ? { note: "Sending creates the channel" } : {})}
                            />
                        )
                    }
                    composerPlaceholder={
                        thread
                            ? "What should it work on?"
                            : target.value
                              ? `Message ${target.value}`
                              : "Write a message"
                    }
                    submitDisabled={
                        waiting === "project" || (!thread && target.value === undefined)
                    }
                    onComposerAttachmentRemove={noop}
                    onComposerAttachmentsSelect={noop}
                    onComposerSend={noop}
                    onComposerValueChange={noop}
                />
            }
            emptyContent={
                <HappyAgentCreateTaskPage
                    happyCloud
                    {...(homeCards ? { homeCards: { cards: HOME_CARDS, onAction: noop } } : {})}
                    newTab={picker}
                    waiting={waiting !== undefined}
                />
            }
            entries={[]}
        />
    );
}

/** The New Tab of a server with projects, on Thread. */
export function newTabWithProjectScreen() {
    return newTabScreen({ ...picker("thread"), project: PROJECT, create: CREATE }, {});
}

/** The window's content region in the 1280×800 design reference, sidebar deducted. */
function region(children: ReactNode, mode: ThemeMode, size = { width: 1000, height: 640 }) {
    return (
        <ThemeScope mode={mode}>
            <div
                data-new-tab-region=""
                style={{
                    background: "var(--surface)",
                    border: "1px solid var(--surface-pressed-overlay)",
                    borderRadius: "8px",
                    display: "flex",
                    height: `${String(size.height)}px`,
                    overflow: "hidden",
                    width: `${String(size.width)}px`,
                }}
            >
                {children}
            </div>
        </ThemeScope>
    );
}

function picker(kind: NewTabKind, channelQuery = "", dmQuery = "", selected?: string) {
    return {
        kind,
        onKindChange: noop,
        goTo: GO_TO,
        channel: channelFinder(channelQuery, kind === "channel" ? selected : undefined),
        dm: dmFinder(dmQuery, kind === "dm" ? selected : undefined),
    };
}

/** Switch freely: every box on the page holds still. */
function LiveSpecimen(props: { mode: ThemeMode }) {
    const [kind, setKind] = useState<NewTabKind>("thread");
    const [channelQuery, setChannelQuery] = useState("");
    const [dmQuery, setDmQuery] = useState("");
    const [channel, setChannel] = useState<Target>({});
    const [dm, setDm] = useState<Target>({});
    const channelProps = channelFinder(
        channelQuery,
        channel.isNew ? undefined : channel.value?.slice(1),
    );
    const dmProps = dmFinder(dmQuery, PEOPLE.find((row) => row.label === dm.value)?.id);
    return region(
        newTabScreen(
            {
                kind,
                onKindChange: setKind,
                goTo: GO_TO,
                channel: {
                    ...channelProps,
                    onQueryChange: setChannelQuery,
                    onRowSelect: (id) => setChannel({ value: `#${id}` }),
                    ...(channelProps.action
                        ? {
                              action: {
                                  ...channelProps.action,
                                  onSelect: () =>
                                      channelQuery.trim()
                                          ? setChannel({
                                                value: `#${channelQuery.trim()}`,
                                                isNew: true,
                                            })
                                          : undefined,
                              },
                          }
                        : {}),
                },
                dm: {
                    ...dmProps,
                    onQueryChange: setDmQuery,
                    onRowSelect: (id) =>
                        setDm({ value: PEOPLE.find((row) => row.id === id)?.label ?? id }),
                },
            },
            kind === "channel" ? channel : kind === "dm" ? dm : {},
        ),
        props.mode,
    );
}

export function NewTabPickerPage() {
    let number = 0;
    const next = () => String(++number).padStart(2, "0");
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A New Tab's page: Thread, Channel or DM over one fixed slot holding the places to go or a finder. The composer, the cards and the slot keep their boxes whichever is chosen."
            title="NewTabPicker"
        >
            <Specimen
                detail="interactive · choose Thread, Channel and DM; pick a channel or person; type a new channel name"
                label="Live · light"
                number={next()}
                stage="app"
            >
                <LiveSpecimen mode="light" />
            </Specimen>
            {(["light", "dark"] as const).map((mode) => (
                <Specimen
                    detail={`${mode} · Thread · Go to Spaces, Plugins and Automations · the server's cards under them`}
                    key={`thread-${mode}`}
                    label={`Thread · ${mode}`}
                    number={next()}
                    stage="app"
                >
                    {region(newTabScreen(picker("thread"), {}), mode)}
                </Specimen>
            ))}
            {(["light", "dark"] as const).map((mode) => (
                <Specimen
                    detail={`${mode} · a server with documents and todo lists · two cards that make one at once, on every kind, never chosen`}
                    key={`create-${mode}`}
                    label={`With things to make · ${mode}`}
                    number={next()}
                    stage="app"
                >
                    {region(newTabScreen({ ...picker("thread"), create: CREATE }, {}), mode, {
                        width: 1000,
                        height: 760,
                    })}
                </Specimen>
            ))}
            <Specimen
                detail="light · a server with projects · Project second, right after Thread, made with one press"
                label="With projects · light"
                number={next()}
                stage="app"
            >
                {region(newTabWithProjectScreen(), "light", { width: 1000, height: 760 })}
            </Specimen>
            {(["light", "dark"] as const).map((mode) => (
                <Specimen
                    detail={`${mode} · the first message is on its way · it stays in the composer, whose send control turns, until the server took it`}
                    key={`sending-${mode}`}
                    label={`Sending · ${mode}`}
                    number={next()}
                    stage="app"
                >
                    {region(
                        newTabScreen(
                            { ...picker("thread"), project: PROJECT, create: CREATE },
                            {},
                            false,
                            "message",
                        ),
                        mode,
                        { width: 1000, height: 760 },
                    )}
                </Specimen>
            ))}
            <Specimen
                detail="light · a project being made · its card turns, and the draft waits to go along"
                label="Making a project · light"
                number={next()}
                stage="app"
            >
                {region(
                    newTabScreen(
                        {
                            ...picker("thread"),
                            project: { ...PROJECT, making: true },
                            create: CREATE,
                        },
                        {},
                        false,
                        "project",
                    ),
                    "light",
                    { width: 1000, height: 760 },
                )}
            </Specimen>
            {([3, 8] as const).flatMap((count) =>
                (["light", "dark"] as const).map((mode) => (
                    <Specimen
                        detail={`${mode} · ${String(count)} things to make, all but two made up · they wrap in the three columns the kinds and the places stand in`}
                        key={`create-${String(count)}-${mode}`}
                        label={`${String(count)} things to make · ${mode}`}
                        number={next()}
                        stage="app"
                    >
                        {region(
                            newTabScreen(
                                { ...picker("thread"), create: CREATE_MORE.slice(0, count) },
                                {},
                            ),
                            mode,
                            { width: 1000, height: 880 },
                        )}
                    </Specimen>
                )),
            )}
            <Specimen
                detail="light · Channel · a document that was not made · the reason in the lede's own two lines"
                label="Not made · light"
                number={next()}
                stage="app"
            >
                {region(
                    newTabScreen(
                        {
                            ...picker("channel"),
                            create: CREATE,
                            createError: "You may not make documents on this server.",
                        },
                        {},
                    ),
                    "light",
                    { width: 1000, height: 760 },
                )}
            </Specimen>
            <Specimen
                detail="light · Channel · nothing typed · New channel, then recent channels · nothing picked yet"
                label="Channel · recents · light"
                number={next()}
                stage="app"
            >
                {region(newTabScreen(picker("channel"), {}), "light")}
            </Specimen>
            <Specimen
                detail="light · Channel · #releases picked · the footer says In #releases"
                label="Channel · picked · light"
                number={next()}
                stage="app"
            >
                {region(
                    newTabScreen(picker("channel", "", "", "releases"), { value: "#releases" }),
                    "light",
                )}
            </Specimen>
            <Specimen
                detail="light · Channel · a new name typed · Create #design-review, then the near matches · sending makes it"
                label="Channel · new name · light"
                number={next()}
                stage="app"
            >
                {region(
                    newTabScreen(picker("channel", "design-review"), {
                        value: "#design-review",
                        isNew: true,
                    }),
                    "light",
                )}
            </Specimen>
            <Specimen
                detail="light · DM · people only: recent conversations with people · Kirill picked"
                label="DM · picked · light"
                number={next()}
                stage="app"
            >
                {region(newTabScreen(picker("dm", "", "", "kirill"), { value: "Kirill" }), "light")}
            </Specimen>
            <Specimen
                detail="dark · DM · nothing picked"
                label="DM · dark"
                number={next()}
                stage="app"
            >
                {region(newTabScreen(picker("dm"), {}), "dark")}
            </Specimen>
            <Specimen
                detail="light · the 720×640 minimum window, sidebar deducted · cards shorten their lines"
                label="Channel · narrow · light"
                number={next()}
                stage="app"
            >
                {region(newTabScreen(picker("channel"), {}), "light", { width: 470, height: 640 })}
            </Specimen>
            <Specimen
                detail="light · no messaging or widgets on this server · Channel, DM and Widgets dimmed, every row keeps its shape"
                label="Thread · no messaging · light"
                number={next()}
                stage="app"
            >
                {region(
                    newTabScreen(
                        {
                            ...picker("thread"),
                            messagingUnavailable: "Not on this server",
                            goTo: GO_TO.map((place) =>
                                place.id === "widgets"
                                    ? { ...place, unavailable: "Not on this server" }
                                    : place,
                            ),
                        },
                        {},
                        false,
                    ),
                    "light",
                )}
            </Specimen>
            <Specimen
                detail="the picker alone, 640px wide · cards 56px, slot 200px, 16px apart"
                label="Picker · dimensions"
                number={next()}
                stage="surface"
            >
                <ThemeScope mode="light">
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "16px",
                            width: "640px",
                        }}
                    >
                        <NewTabPicker {...picker("channel", "", "", "support")} />
                        <DimensionRule label="640px max · cards 56px · 16px · slot 200px" />
                    </div>
                </ThemeScope>
            </Specimen>
        </ComponentPage>
    );
}
