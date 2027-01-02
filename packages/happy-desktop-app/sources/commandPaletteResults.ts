import { happyAgentTeamProjectIs, happyAgentTeamProjectOpens } from "happy-desktop-state";
import type { EntityIconTile } from "happy-desktop-ui";
import { formatDate, t } from "happy-desktop-i18n";
import type {
    HappyAgentArtifact,
    HappyAgentArtifactTitlesSnapshot,
    HappyAgentArtifactType,
    HappyAgentBot,
    HappyAgentBotSubtask,
    HappyAgentRecentTabMemory,
    HappyAgentFileTabKind,
    HappyAgentProjectGroup,
    HappyAgentSessionSummary,
    HappyAgentSurface,
    HappyAgentSurfaceId,
    HappyAgentTask,
    HappyAgentWorktreeGroup,
    HappyAgentLinkOpenPlacement,
    HappyAgentSearchHit,
    HappyAgentSearchPageId,
    CommandPaletteScope,
    ScrollbarVisibility,
    ThemeMode,
} from "happy-desktop-state";
import {
    happyMessageLinkFormat,
    happyMessagingChannelTitle,
    type HappyMessagingChannelId,
    type HappyMessagingMessageId,
    type HappyMessagingSnapshot,
    happyAgentEntityTile,
    happyAgentTaskContentRead,
} from "happy-desktop-state";
import {
    fuseSearchResults,
    HAPPY_AGENT_UNTITLED_SESSION_TITLE,
    happyAgentArtifactTypeLabel,
    happyAgentSessionGroupIdOf,
    happyAgentSurfaceShown,
    happyAgentVaultNameShown,
    happyAgentVaultPathShown,
} from "happy-desktop-state";
import {
    commandShortcut,
    surfaceTypeIcon,
    surfaceTypeLabel,
    type CommandPaletteRowEmphasis,
    type CommandShortcut,
    type IconName,
    type LottieSceneName,
} from "happy-desktop-ui";
import { APP_SHORTCUTS } from "./appShortcuts";
import {
    TASK_CONTENT_KINDS,
    type TaskContentKindEntry,
    taskContentKindOf,
    taskNameShown,
} from "./taskContentKinds";
import { happyAgentSettingsCategoryAvailable } from "./happyAgentSettingsCategoryAvailable";

/**
 * What the command palette offers, derived from the snapshots the window is
 * already reading.
 *
 * Nothing here is stored. The palette holds a query and a highlight; every row
 * under them is recomputed from live state at render time, so a session that
 * finishes, a checkout that appears, or a setting changed from the row itself
 * is reflected without the palette asking anyone for fresh data.
 *
 * The transform is deliberately a plain function over explicit inputs rather
 * than a hook, keeping its answers independent of the UI rendering them.
 */

/**
 * The leading mark on a row: a chosen glyph, the thing's own picture, or the
 * product's own mark for the kind of news the row is.
 *
 * One lane with one occupant, decided here rather than by whichever of several
 * optional fields happened to be set. An update wears the orange arrow because
 * it is an update, not because a row somewhere named that glyph.
 */
export type CommandPaletteGlyph =
    | { readonly kind: "icon"; readonly name: IconName }
    /**
     * The rounded tile the sidebar gives a bot, a task, or a project: its
     * picture, else its glyph, else the live placeholder its seed picks, else
     * its initials.
     */
    | {
          readonly kind: "avatar";
          /** A task whose owner left it wears their face in black and white. */
          readonly grayscale?: boolean;
          readonly initials: string;
          readonly imageUrl?: string;
          /** Says `imageUrl` is an icon in this colour, drawn on its own tinted tile. */
          readonly imageTile?: EntityIconTile;
          readonly icon?: IconName;
          readonly placeholderSeed?: string;
      }
    | { readonly kind: "emphasis"; readonly emphasis: CommandPaletteRowEmphasis };

/**
 * What committing a row does. It is data rather than a callback because the
 * surface that owns navigation, the workspace stores, and the update is the one
 * that must perform it; this module decides what is offered, not what happens.
 */
export type CommandPaletteCommand =
    | {
          readonly kind: "chatOpen";
          readonly happyAgentId: string;
          readonly groupId: string;
          /** Absent for a project its reader has no agent in yet, which making one goes to. */
          readonly chatId?: string;
          /** A closed session has to be restored before it can be addressed. */
          readonly archived: boolean;
      }
    /** A bot the reader hid: put back in the sidebar, and then opened on its conversation. */
    | {
          readonly kind: "hiddenBotOpen";
          readonly happyAgentId: string;
          readonly botId: HappyAgentBot["id"];
          readonly groupId: string;
          readonly chatId: string;
      }
    | { readonly kind: "workspaceOpen"; readonly happyAgentId: string; readonly groupId: string }
    | { readonly kind: "surfaceOpen"; readonly happyAgentId: string; readonly surfaceId: string }
    | {
          readonly kind: "messagingChannelOpen";
          readonly channelId: HappyMessagingChannelId;
          /** The message to open it at, highlighted. */
          readonly messageId?: HappyMessagingMessageId;
      }
    | {
          readonly kind: "spaceOpen";
          readonly happyAgentId: string;
          readonly spaceId: string;
          readonly preview: boolean;
      }
    | { readonly kind: "artifactOpen"; readonly happyAgentId: string; readonly artifactId: string }
    /** A person's profile on a Happy Cloud server. */
    | { readonly kind: "userProfileOpen"; readonly happyAgentId: string; readonly userId: string }
    /**
     * A `happy://` link the window opens as the same link in a message would:
     * a conversation the sidebar does not list, or one message in it, which
     * it opens at and marks.
     */
    | { readonly kind: "happyLinkOpen"; readonly happyAgentId: string; readonly url: string }
    | {
          readonly kind: "automatonOpen";
          readonly happyAgentId: string;
          readonly automatonId: string;
      }
    /** A bot the reader has never talked to: their conversation with it, made and opened. */
    | { readonly kind: "botOpen"; readonly happyAgentId: string; readonly botId: string }
    /** A folder or file in a vault, opened in its vault as its own row there would open it. */
    | {
          readonly kind: "vaultItemOpen";
          readonly happyAgentId: string;
          readonly surfaceId: string;
          readonly itemId: string;
      }
    | {
          readonly kind: "fileOpen";
          readonly happyAgentId: string;
          readonly groupId: string;
          readonly path: string;
          readonly fileKind: HappyAgentFileTabKind;
      }
    | { readonly kind: "sessionCreate" }
    | { readonly kind: "workspaceCreate" }
    | { readonly kind: "taskCreate" }
    | { readonly kind: "botCreate" }
    | { readonly kind: "settingsOpen" }
    | { readonly kind: "settingsSectionOpen"; readonly section: string }
    /** One of the places a New Tab's Go to opens. */
    | { readonly kind: "placeOpen"; readonly place: CommandPalettePlace }
    | { readonly kind: "updateApply" }
    /** Folds the window's sidebar away or brings it back, to the state the row names. */
    | { readonly kind: "sidebarHiddenUpdate"; readonly hidden: boolean }
    | { readonly kind: "panelToggle" };

/** A row that goes somewhere or does something, and then closes the palette. */
export interface CommandPaletteCommandRow {
    readonly kind: "command";
    readonly id: string;
    readonly title: string;
    /** The quiet second line: where a chat lives, what a file's path is. */
    readonly meta?: string;
    /** Set when the second line is a path, which gives up its head rather than its folder name. */
    readonly metaOverflow?: "start";
    readonly glyph: CommandPaletteGlyph;
    /** The chord that does the same thing outside the palette, shown as a cap. */
    readonly shortcut?: CommandShortcut;
    /** When the reader last visited it, in epoch milliseconds, for a row of what they visited. */
    readonly visitedAt?: number;
    readonly command: CommandPaletteCommand;
}

/**
 * A setting the reader can change without leaving the palette. The row carries
 * the setting's current value and the value committing it would move to, so the
 * surface renders the real control and dispatches one typed action rather than
 * deciding what "next" means for each kind of control.
 */
export type CommandPaletteSettingRow =
    | (CommandPaletteSettingRowBase & {
          readonly setting: "themeMode";
          readonly control: {
              readonly kind: "segmented";
              readonly value: ThemeMode;
              readonly segments: readonly { readonly value: ThemeMode; readonly label: string }[];
              readonly next: ThemeMode;
          };
      })
    | (CommandPaletteSettingRowBase & {
          readonly setting: "scrollbarVisibility";
          readonly control: {
              readonly kind: "segmented";
              readonly value: ScrollbarVisibility;
              readonly segments: readonly {
                  readonly value: ScrollbarVisibility;
                  readonly label: string;
              }[];
              readonly next: ScrollbarVisibility;
          };
      })
    | (CommandPaletteSettingRowBase & {
          readonly setting: "linkOpenPlacement";
          readonly control: {
              readonly kind: "segmented";
              readonly value: HappyAgentLinkOpenPlacement;
              readonly segments: readonly {
                  readonly value: HappyAgentLinkOpenPlacement;
                  readonly label: string;
              }[];
              readonly next: HappyAgentLinkOpenPlacement;
          };
      })
    | (CommandPaletteSettingRowBase & {
          readonly setting: "titleShimmer";
          readonly control: {
              readonly kind: "switch";
              readonly checked: boolean;
              readonly next: boolean;
          };
      });

export interface CommandPaletteSettingRowBase {
    readonly kind: "setting";
    readonly id: string;
    /** The settings surface's own wording, so the palette row is that row. */
    readonly label: string;
    /** The glyph in the row's leading lane, beside every other row's. */
    readonly icon: IconName;
    readonly description: string;
    /** The control's DOM id, which the row's label points at. */
    readonly controlId: string;
}

export type CommandPaletteRow = CommandPaletteCommandRow | CommandPaletteSettingRow;

/** The sections the palette offers. */
export type CommandPaletteSectionId =
    | "update"
    | "recent"
    /** What a typed query finds by name among what this window holds. */
    | "results"
    | "actions"
    | "settings"
    | "archived"
    /** What only the Happy Agent's search found by name, once it answers. */
    | "more"
    /** Where the Happy Agent's search found the words inside something: one row per chat. */
    | "mentions";

export interface CommandPaletteSection {
    readonly id: CommandPaletteSectionId;
    /** The caption over the rows; absent for a section that is one piece of news. */
    readonly label?: string;
    readonly rows: readonly CommandPaletteRow[];
}

export interface CommandPaletteResults {
    readonly sections: readonly CommandPaletteSection[];
    /**
     * Every offered row, in the order the sections show them. This is the index
     * space the palette's highlight addresses: the reader arrows through one
     * list, not through sections.
     */
    readonly rows: readonly CommandPaletteRow[];
    /**
     * The flat indexes of the rows ⌘1…⌘9 open, in that order: the rows that
     * go somewhere — work and files — and never an action or a setting, whose
     * own chords or controls already say what they do.
     */
    readonly numbered: readonly number[];
}

/** One tab of the open workspace, as the surface that owns the strip states it. */
export type CommandPaletteTab =
    | { readonly kind: "session"; readonly id: string; readonly title: string }
    | {
          readonly kind: "file";
          readonly id: string;
          readonly path: string;
          readonly fileKind: HappyAgentFileTabKind;
          /** The glyph the strip gave this file, derived from its type. */
          readonly icon: IconName;
      };

/**
 * Where the reader is and what they could do from there.
 *
 * It is stated apart from the query and settings values so the available
 * actions depend only on the addressed workspace and machine.
 */
export interface CommandPaletteContext {
    readonly happyCloud?: boolean;
    /** The machine whose work the palette lists: the one the address names. */
    readonly happyAgentId: string;
    readonly projects: readonly HappyAgentProjectGroup[];
    /** The machine's bots, the hidden ones included: those are found, not suggested. */
    readonly bots: readonly HappyAgentBot[];
    /** The tasks the reader has joined, in their own order: the sidebar's Tasks. */
    readonly tasks: readonly HappyAgentTask[];
    /**
     * Every task the machine lists, joined or not, archived or not — what the
     * task browser offers. Absent where the workspace has not been read.
     */
    readonly taskDirectory?: readonly HappyAgentTask[];
    /**
     * What the sidebar on screen lists at its top level: the joined tasks, the
     * bots the reader has not hidden, and the projects with their worktrees
     * unless Projects is switched off.
     */
    readonly sidebarListing: {
        readonly botsHidden: ReadonlySet<string>;
        readonly projectsHidden: boolean;
    };
    /** The reader's user ID on a server with projects, which open on their own agent. */
    readonly projectViewerId?: string;
    /**
     * The chats, files and artifacts this window has opened, most recently
     * first, as the workspace remembers them across launches. It is the one record of the
     * reader's own switching: a visit is what puts a row near the top.
     */
    readonly visits: readonly HappyAgentRecentTabMemory[];
    /**
     * What the artifacts among the visits are called, as the machine's live
     * titles answer by id. An artifact not read yet is absent.
     */
    readonly artifactTitles?: HappyAgentArtifactTitlesSnapshot;
    /** The addressed project or worktree, when the address names one. */
    readonly groupId?: string;
    /**
     * The chat on screen. It is the one chat a reader never needs offered back
     * to them, so the empty palette leaves it out of what was worked on last.
     */
    readonly chatId?: string;
    /** Sessions the host still holds after taking them out of their strips. */
    readonly archivedSessions: readonly HappyAgentSessionSummary[];
    /** The open workspace's tabs, in the order its strip shows them. */
    readonly tabs: readonly CommandPaletteTab[];
    /**
     * The update this window can apply right now. Supplied only once it is
     * downloaded and there is something to apply it with, because a row that
     * offers to update and then does nothing is worse than no row.
     */
    readonly updateReady?: { readonly action: "refresh" | "restart"; readonly version?: string };
    /** Whether a new chat can be started where the reader currently is. */
    readonly sessionCreateAvailable: boolean;
    /** Whether a new workspace can be made in the addressed project. */
    readonly workspaceCreateAvailable: boolean;
    /** Whether a new task can be made on the addressed Happy Agent. */
    readonly taskCreateAvailable: boolean;
    /**
     * Whether the addressed Happy Agent names new bots itself. Its new sidebar has no
     * Bots heading to hold a +; Happy Cloud's bots are made by asking for one.
     */
    readonly botCreateAvailable?: boolean;
    /**
     * The window's fold of its left side, when this window owns one. Absent,
     * nothing outside the shell can fold it, so no row offers to.
     */
    readonly sidebar?: { readonly hidden: boolean };
    /**
     * The open workspace's secondary pane, when it has one to show: a checkout
     * still being prepared has nothing to put in it.
     */
    readonly panel?: { readonly open: boolean };
}

/**
 * The machine's Surfaces as its catalog last read them: what a typed query
 * finds among the shared Surfaces. Absent on a machine that has no Surfaces.
 */
export interface CommandPaletteSurfaceSources {
    /** Every Surface on the machine, joined or not. */
    readonly surfaces: readonly HappyAgentSurface[];
    /** The ones in the reader's sidebar. */
    readonly joined: ReadonlySet<HappyAgentSurfaceId>;
    /** A Happy Cloud server's vaults, which are vaults and no Surfaces. */
    readonly vaultsOnly?: boolean;
}

export interface CommandPaletteInput extends CommandPaletteContext {
    readonly query: string;
    /** One kind of thing the reader narrowed the search to; absent or everything, all of them. */
    readonly scope?: CommandPaletteScope;
    /**
     * What the Happy Agent's search found for this same query, once it
     * has answered. Absent, the palette's own answer stands alone.
     */
    readonly remote?: readonly HappyAgentSearchHit[];
    /**
     * The search finds only what the reader may open, so a conversation no
     * list here holds is offered on its own, opened by its link.
     */
    readonly remoteOpenable?: boolean;
    /** A found message opens its conversation at it, marked (`capabilities.messageWindow`). */
    readonly messageReveal?: boolean;
    /** A found bot the reader has no conversation with can be opened, which makes one. */
    readonly botOpenable?: boolean;
    readonly surfaces?: CommandPaletteSurfaceSources;
    readonly messaging?: HappyMessagingSnapshot;
    /** The artifacts the palette's own catalog has read, newest first. */
    readonly artifacts?: readonly HappyAgentArtifact[];
    /** The automata the machine lists, archived ones included; absent where it keeps none. */
    readonly automata?: readonly {
        readonly id: string;
        readonly name: string;
        readonly archived: boolean;
        readonly updatedAt: number;
        /** Its picture or icon, drawn as its row draws it. */
        readonly imageUrl?: string;
        readonly imageTile?: EntityIconTile;
    }[];
    /** The Happy Spaces this window opened, with the titles it read; absent without Spaces. */
    readonly spaces?: readonly {
        readonly id: string;
        readonly title: string;
        readonly preview: boolean;
        /** Its own icon's picture, when it wears one. */
        readonly imageUrl?: string | undefined;
        /** Says `imageUrl` is an icon in this colour, drawn on its own tinted tile. */
        readonly imageTile?: EntityIconTile | undefined;
    }[];
    readonly themeMode: ThemeMode;
    readonly themeModes?: readonly ThemeMode[];
    /** The person's saved themes, offered after the built-in ones. */
    readonly themes?: readonly { readonly mode: ThemeMode; readonly label: string }[];
    readonly scrollbarVisibility: ScrollbarVisibility;
    readonly linkOpenPlacement: HappyAgentLinkOpenPlacement;
    readonly titleShimmerEnabled: boolean;
    /** The New Tab's places this window can open, the only pages search offers; absent, none. */
    readonly places?: ReadonlySet<CommandPalettePlace>;
}

/** How many rows a typed query's section shows before it stops. */
const SECTION_LIMIT = 6;
/** How many places the reader visited last the empty palette lists. */
const RECENT_LIMIT = 50;
function themeSegments(): readonly { readonly value: ThemeMode; readonly label: string }[] {
    const words = t().app.palette;
    return [
        { value: "system", label: words.themeSystem },
        { value: "light", label: words.themeLight },
        { value: "dark", label: words.themeDark },
        { value: "midnight", label: words.themeMidnight },
    ];
}

function scrollbarSegments(): readonly {
    readonly value: ScrollbarVisibility;
    readonly label: string;
}[] {
    const words = t().app.palette;
    return [
        { value: "automatic", label: words.scrollbarAutomatic },
        { value: "always", label: words.scrollbarAlways },
    ];
}

function linkOpenSegments(): readonly {
    readonly value: HappyAgentLinkOpenPlacement;
    readonly label: string;
}[] {
    const words = t().app.palette;
    return [
        { value: "panel", label: words.linkPanel },
        { value: "browser", label: words.linkBrowser },
    ];
}

/**
 * The settings destinations the palette can only send the reader to.
 *
 * The four switchable settings above are absent here: they are answered in the
 * palette itself. These are the ones whose control needs a catalog, an account,
 * or a whole page behind it, so the honest offer is the page. Their section ids
 * are the ones `HAPPY_AGENT_SETTINGS_CATEGORIES` addresses.
 */
function settingsJumps(): readonly {
    readonly id: string;
    readonly title: string;
    readonly section: string;
    /** The category as the settings window names it, so it can be searched for. */
    readonly sectionLabel: string;
    readonly icon: IconName;
    /** Extra words this row answers to, beyond its own title. */
    readonly keywords: string;
}[] {
    const words = t().app.palette.settings;
    const sections = t().app.palette.sections;
    return [
        {
            id: "settings:general",
            title: words.generalTitle,
            section: "general",
            sectionLabel: sections.general,
            icon: "settings",
            keywords: words.generalKeywords,
        },
        {
            id: "settings:sharing",
            title: words.sharingTitle,
            section: "sharing",
            sectionLabel: sections.sharing,
            icon: "bell",
            keywords: words.sharingKeywords,
        },
        {
            id: "settings:account",
            title: words.accountTitle,
            section: "account",
            sectionLabel: sections.account,
            icon: "users",
            keywords: words.accountKeywords,
        },
        {
            id: "settings:experimental",
            title: words.experimentalTitle,
            section: "experimental",
            sectionLabel: sections.experimental,
            icon: "zap",
            keywords: words.experimentalKeywords,
        },
        {
            id: "settings:file-tiers",
            title: words.fileTiersTitle,
            section: "file-tiers",
            sectionLabel: sections.fileTiers,
            icon: "file-diff",
            keywords: words.fileTiersKeywords,
        },
        {
            id: "settings:instructions",
            title: words.instructionsTitle,
            section: "instructions",
            sectionLabel: sections.instructions,
            icon: "doc",
            keywords: words.instructionsKeywords,
        },
        {
            id: "settings:secrets",
            title: words.secretsTitle,
            section: "secrets",
            sectionLabel: sections.secrets,
            icon: "lock",
            keywords: words.secretsKeywords,
        },
        {
            id: "settings:providers",
            title: words.providersTitle,
            section: "providers",
            sectionLabel: sections.providers,
            icon: "globe",
            keywords: words.providersKeywords,
        },
        {
            id: "settings:usage",
            title: words.usageTitle,
            section: "usage",
            sectionLabel: sections.usage,
            icon: "zap",
            keywords: words.usageKeywords,
        },
        {
            id: "settings:mobile-access",
            title: words.mobileAccessTitle,
            section: "mobile-access",
            sectionLabel: sections.mobileAccess,
            icon: "mobile",
            keywords: words.mobileAccessKeywords,
        },
        {
            id: "settings:debug",
            title: words.debugTitle,
            section: "debug",
            sectionLabel: sections.debug,
            icon: "code",
            keywords: words.debugKeywords,
        },
        {
            id: "settings:voice",
            title: words.voiceTitle,
            section: "voice",
            sectionLabel: sections.voice,
            icon: "call",
            keywords: words.voiceKeywords,
        },
        {
            id: "settings:default-model",
            title: words.defaultModelTitle,
            section: "general",
            sectionLabel: sections.general,
            icon: "settings",
            keywords: words.defaultModelKeywords,
        },
        {
            id: "settings:permission-mode",
            title: words.permissionModeTitle,
            section: "general",
            sectionLabel: sections.general,
            icon: "settings",
            keywords: words.permissionModeKeywords,
        },
    ];
}

/** The second line under a chat: the workspace it belongs to. */
function groupMeta(project: HappyAgentProjectGroup, worktree?: HappyAgentWorktreeGroup): string {
    return worktree ? `${project.name} / ${worktree.name}` : project.name;
}

/**
 * The project a group id belongs to, and the worktree when the id is one.
 *
 * The window has the same lookup for its sidebar; this module keeps its own so
 * it stays a plain transform of its inputs and can be read on its own.
 */
function groupFind(
    projects: readonly HappyAgentProjectGroup[],
    groupId: string | undefined,
):
    | { readonly project: HappyAgentProjectGroup; readonly worktree?: HappyAgentWorktreeGroup }
    | undefined {
    if (groupId === undefined) return undefined;
    for (const project of projects) {
        if (project.id === groupId) return { project };
        for (const worktree of project.worktrees)
            if (worktree.id === groupId) return { project, worktree };
    }
    return undefined;
}

/**
 * How well a piece of text answers the query, lower being better, `undefined`
 * being not at all.
 *
 * Three ranks and no scoring library: a title that starts with what was typed,
 * a word inside it that does, and finally the text merely containing it. That
 * ordering is the whole of what a reader expects from a palette, and anything
 * cleverer would have to explain itself every time it was wrong.
 */
function textRank(text: string, query: string): number | undefined {
    const haystack = text.toLowerCase();
    if (haystack.startsWith(query)) return 0;
    let index = haystack.indexOf(query);
    while (index > 0) {
        if (!/[a-z0-9]/.test(haystack[index - 1])) return 1;
        index = haystack.indexOf(query, index + 1);
    }
    return haystack.includes(query) ? 2 : undefined;
}

/**
 * How well text answers a query of several words typed in any order: each word
 * has to be found in it, and the text ranks as its weakest word does — never as
 * a prefix, which only the whole query in its own order can be.
 */
function wordsRank(text: string, words: readonly string[]): number | undefined {
    if (words.length < 2) return undefined;
    let worst = 1;
    for (const word of words) {
        const rank = textRank(text, word);
        if (rank === undefined) return undefined;
        worst = Math.max(worst, rank);
    }
    return worst;
}

/** How well one name answers a query, whole or word by word in any order; lower is better. */
export function commandPaletteTextRank(text: string, query: string): number | undefined {
    return (
        textRank(text, query) ??
        wordsRank(
            text,
            query.split(/\s+/u).filter((word) => word.length > 0),
        )
    );
}

/**
 * A row's rank over its title and its supporting text. Anything that is not the
 * title is demoted below every title match, so a chat whose name contains the
 * query is never pushed under one whose folder happens to.
 */
const SECONDARY_PENALTY = 3;

function rowRank(
    query: string,
    title: string,
    ...secondary: (string | undefined)[]
): number | undefined {
    const words = query.split(/\s+/u).filter((word) => word.length > 0);
    const primary = commandPaletteTextRank(title, query);
    if (primary === 0) return 0;
    let best = primary;
    const demote = (rank: number | undefined) => {
        if (rank === undefined) return;
        const demoted = rank + SECONDARY_PENALTY;
        if (best === undefined || demoted < best) best = demoted;
    };
    const supporting = secondary.filter((text): text is string => text !== undefined);
    for (const text of supporting) demote(textRank(text, query));
    // The words of one query may be split between the title and what the row
    // answers to: "fold sidebar" is one keyword of Hide sidebar and one word of
    // its title.
    if (supporting.length > 0) demote(wordsRank([title, ...supporting].join(" "), words));
    return best;
}

/** A row offered by a match, carried with what orders it against its peers. */
interface Ranked {
    readonly row: CommandPaletteRow;
    /**
     * The thing's search key, `<type>:<id>`, for a row a typed query
     * finds: the key the Happy Agent's answer names the same thing by.
     */
    readonly key?: string;
    readonly rank: number;
    /** Among equal matches, lower first: a Surface the reader joined before one they did not. */
    readonly tier?: number;
    /** Epoch milliseconds of last activity, for the entities that have one. */
    readonly updatedAt: number;
    /** How long ago the reader last opened it, for work: 0 for the last thing opened. */
    readonly visit?: number;
}

/**
 * Ranked rows in the order the palette lists them: best match first, most
 * recently active first among equals, and otherwise exactly the order they were
 * offered in — `sort` is stable, so nothing shuffles between keystrokes.
 */
function rankedOf(rows: readonly Ranked[], limit: number): Ranked[] {
    return [...rows]
        .sort(
            (left, right) =>
                left.rank - right.rank ||
                (left.tier ?? 0) - (right.tier ?? 0) ||
                right.updatedAt - left.updatedAt,
        )
        .slice(0, limit);
}

/** Up to two initials from a name, the way the sidebar marks a face without a picture. */
function initialsOf(name: string): string {
    return name
        .trim()
        .split(/\s+/u)
        .filter((word) => word.length > 0)
        .slice(0, 2)
        .map((word) => word.slice(0, 1).toUpperCase())
        .join("");
}

/**
 * A task's face, as its sidebar row wears it: its own icon; in a team the owner's photo,
 * else the owner's placeholder; a task nobody owns, or any task on a
 * standalone machine, the placeholder its own id picks. Black and white once
 * the owner has left it.
 */
function taskGlyph(task: HappyAgentTask): CommandPaletteGlyph {
    if (task.avatar)
        return {
            kind: "avatar",
            initials: "",
            imageUrl: task.avatar.url,
            ...(task.avatar.icon ? { imageTile: happyAgentEntityTile(task.avatar.icon) } : {}),
        };
    const content = taskContentKindOf(task);
    if (content) return { kind: "icon", name: content.icon };
    const owner = task.owner;
    return {
        kind: "avatar",
        initials: owner?.name === undefined ? "" : initialsOf(owner.name),
        ...(owner?.avatar
            ? { imageUrl: owner.avatar.url }
            : { placeholderSeed: owner?.userId ?? task.id }),
        ...(task.ownerLeftAt === null ? {} : { grayscale: true }),
    };
}

/**
 * A bot's face, as its sidebar row wears it: its picture, else the placeholder
 * its id picks; the Chief of Staff never wears one.
 */
function botGlyph(bot: HappyAgentBot): CommandPaletteGlyph {
    return {
        kind: "avatar",
        initials: initialsOf(bot.name),
        ...(bot.avatar
            ? {
                  imageUrl: bot.avatar.url,
                  ...(bot.avatar.icon ? { imageTile: happyAgentEntityTile(bot.avatar.icon) } : {}),
              }
            : bot.systemKey === "chief_of_staff"
              ? {}
              : { placeholderSeed: bot.id }),
    };
}

/**
 * A project's face, as its sidebar row wears it: the picture derived from its
 * remote, else the placeholder its id picks. The catch-all project has no
 * remote and a placeholder would read as one more repository, so it wears a
 * house.
 */
function projectGlyph(project: HappyAgentProjectGroup): CommandPaletteGlyph {
    return {
        kind: "avatar",
        initials: project.name.slice(0, 1).toUpperCase(),
        placeholderSeed: project.id,
        ...(project.avatar ? { imageUrl: project.avatar.url } : {}),
        ...(project.kind === "home" ? { icon: "home" as const } : {}),
    };
}

/** What a task is called beside its name: a quest or a document is what it holds. */
function taskKindText(content: TaskContentKindEntry | undefined): string {
    return content?.words().label ?? t().app.activity.task;
}

/** Every subtask under some work, at any depth. */
function subtasksOf(subtasks: readonly HappyAgentBotSubtask[]): HappyAgentBotSubtask[] {
    return subtasks.flatMap((subtask) => [subtask, ...subtasksOf(subtask.subtasks)]);
}

/**
 * One piece of top-level work the palette can open — a task, a bot, a project
 * or one of its worktrees, a project's chat, a closed session — with
 * what orders it against the rest.
 *
 * Subtasks are never work of their own here. They are opened from the work
 * that started them, rarely on their own, so a row each would bury the work
 * the reader is about to open under work it delegated. Their titles still
 * answer a search, ranked below the parent's own name, and opening one counts
 * as a visit to the parent.
 */
interface WorkOffer {
    readonly row: CommandPaletteCommandRow;
    /** Its search key: `agent:` and the conversation for a chat, a task, or a bot. */
    readonly key: string;
    /**
     * 0 for a top-level row of the sidebar on screen, 1 for any other live
     * work, 2 for work that is over — an archived task, a closed session —
     * which sinks below every live answer however well it matches.
     */
    readonly tier: 0 | 1 | 2;
    /** Sessions whose visit is a visit to this work: its own and its subtasks'. */
    readonly sessions: ReadonlySet<string>;
    /** Workspaces whose every visit counts: a project's or worktree's own. */
    readonly groups: ReadonlySet<string>;
    /** Words it answers to below its title: its subtasks' titles. */
    readonly keywords: readonly string[];
    /** Epoch milliseconds of its newest content, the tiebreak among the unvisited. */
    readonly updatedAt: number;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Everything the reader could open on this machine, each once, as the sidebar
 * on screen would place it.
 *
 * The sidebar's top level is the joined tasks, the bots not hidden, and the
 * projects with their worktrees unless Projects is switched off. Everything else — tasks not joined or
 * archived, hidden bots, a project's chats, sessions the host has closed — is
 * still found, below.
 */
function workOffers(context: CommandPaletteContext): WorkOffer[] {
    const happyAgentId = context.happyAgentId;
    const listing = context.sidebarListing;
    const offers: WorkOffer[] = [];
    const offered = new Set<string>();
    const push = (offer: WorkOffer) => {
        if (offered.has(offer.row.id)) return;
        offered.add(offer.row.id);
        offers.push(offer);
    };
    const chatOpen = (groupId: string, chatId: string | undefined, archived = false) => ({
        kind: "chatOpen" as const,
        happyAgentId,
        groupId,
        ...(chatId === undefined ? {} : { chatId }),
        archived,
    });
    // The checkouts a subtask works in are that subtask's, not rows of their own.
    const subtaskWorkspaces = new Set<string>();

    const joined = new Set(context.tasks.map((task) => task.id as string));
    const tasks = [
        ...context.tasks,
        ...(context.taskDirectory ?? []).filter((task) => !joined.has(task.id)),
    ];
    for (const task of tasks) {
        const subtasks = subtasksOf(task.subtasks);
        for (const subtask of subtasks) subtaskWorkspaces.add(subtask.workspaceId);
        const listed = joined.has(task.id) && !task.archived;
        push({
            key: `agent:${task.conversation.id}`,
            tier: task.archived ? 2 : listed ? 0 : 1,
            sessions: new Set([
                task.conversation.id,
                ...subtasks.map((sub) => sub.conversation.id),
            ]),
            groups: NONE,
            keywords: subtasks.map((subtask) => subtask.conversation.title),
            updatedAt: task.conversation.updatedAt,
            row: {
                kind: "command",
                id: `task:${task.id}`,
                title: taskNameShown(task).label,
                meta: task.archived
                    ? t().app.palette.archivedTask
                    : !joined.has(task.id)
                      ? t().app.palette.taskNotJoined
                      : // Whose task it is shows in its picture, not in words.
                        taskKindText(taskContentKindOf(task)),
                glyph: taskGlyph(task),
                command: chatOpen(
                    task.workspaceId,
                    happyAgentTeamProjectIs(task)
                        ? happyAgentTeamProjectOpens(task, context.projectViewerId)
                        : task.conversation.id,
                ),
            },
        });
    }
    for (const bot of context.bots) {
        const subtasks = subtasksOf(bot.subtasks);
        for (const subtask of subtasks) subtaskWorkspaces.add(subtask.workspaceId);
        const listed = !listing.botsHidden.has(bot.id);
        push({
            key: `agent:${bot.conversation.id}`,
            tier: listed ? 0 : 1,
            sessions: new Set([bot.conversation.id, ...subtasks.map((sub) => sub.conversation.id)]),
            groups: NONE,
            keywords: subtasks.map((subtask) => subtask.conversation.title),
            updatedAt: bot.conversation.updatedAt,
            row: {
                kind: "command",
                id: `bot:${bot.id}`,
                title: bot.name,
                meta: listed ? t().app.activity.bot : t().app.palette.hiddenBot,
                glyph: botGlyph(bot),
                command: listed
                    ? chatOpen(bot.workspaceId, bot.conversation.id)
                    : {
                          kind: "hiddenBotOpen",
                          happyAgentId,
                          botId: bot.id,
                          groupId: bot.workspaceId,
                          chatId: bot.conversation.id,
                      },
            },
        });
    }
    const projectsListed = !listing.projectsHidden;
    for (const project of context.projects) {
        push({
            key: `project:${project.id}`,
            tier: projectsListed ? 0 : 1,
            sessions: NONE,
            groups: new Set([project.id]),
            keywords: [],
            updatedAt: project.updatedAt,
            row: {
                kind: "command",
                id: `workspace:${project.id}`,
                title: project.name,
                meta: project.displayPath,
                metaOverflow: "start",
                glyph: projectGlyph(project),
                command: { kind: "workspaceOpen", happyAgentId, groupId: project.id },
            },
        });
        for (const worktree of project.worktrees) {
            if (subtaskWorkspaces.has(worktree.id)) continue;
            push({
                key: `workspace:${worktree.id}`,
                tier: projectsListed ? 0 : 1,
                sessions: NONE,
                groups: new Set([worktree.id]),
                keywords: [],
                updatedAt: worktree.updatedAt,
                row: {
                    kind: "command",
                    id: `workspace:${worktree.id}`,
                    title: worktree.name,
                    meta: project.name,
                    glyph: { kind: "icon", name: "branch" },
                    command: { kind: "workspaceOpen", happyAgentId, groupId: worktree.id },
                },
            });
        }
    }
    // A project's chats are its tabs, not sidebar rows.
    for (const project of context.projects) {
        const groups = [
            { worktree: undefined, conversations: project.conversations },
            ...project.worktrees.map((worktree) => ({
                worktree,
                conversations: worktree.conversations,
            })),
        ];
        for (const { worktree, conversations } of groups)
            for (const summary of conversations)
                push({
                    key: `agent:${summary.id}`,
                    tier: 1,
                    sessions: new Set([summary.id]),
                    groups: NONE,
                    keywords: [],
                    updatedAt: summary.updatedAt,
                    row: {
                        kind: "command",
                        id: `chat:${summary.id}`,
                        title: summary.title,
                        meta: groupMeta(project, worktree),
                        glyph: { kind: "icon", name: "chat" },
                        command: chatOpen(worktree?.id ?? project.id, summary.id),
                    },
                });
    }
    for (const session of context.archivedSessions) {
        // A delegated chat is opened by the session that runs it, never alone.
        if (session.parentSessionId !== undefined) continue;
        const groupId = happyAgentSessionGroupIdOf(session);
        const owner = groupFind(context.projects, groupId);
        if (!owner) continue;
        push({
            key: `agent:${session.id}`,
            tier: 2,
            sessions: new Set([session.id]),
            groups: NONE,
            keywords: [],
            updatedAt: session.lastMessageAt ?? session.updatedAt,
            row: {
                kind: "command",
                id: `chat:${session.id}`,
                title: session.title?.trim() || HAPPY_AGENT_UNTITLED_SESSION_TITLE,
                meta: t().app.palette.closed({ group: groupMeta(owner.project, owner.worktree) }),
                // Closed sessions wear the recents glyph, exactly as the
                // workspace's own history menu marks them.
                glyph: { kind: "icon", name: "history" },
                command: chatOpen(groupId, session.id, true),
            },
        });
    }
    return offers;
}

/**
 * How recently the reader opened each piece of work: 0 for the last thing
 * opened, larger for longer ago, `Infinity` for never on this machine.
 *
 * The visits are the workspace's own record of switching — every session the
 * window opened, newest first — so the work the reader keeps coming back to is
 * the work at the top, and what they never open (a subagent, a folder they
 * added once) sinks without any rule naming it.
 */
function visitOrder(
    offers: readonly WorkOffer[],
    visits: readonly HappyAgentRecentTabMemory[],
): Map<WorkOffer, number> {
    const bySession = new Map<string, number>();
    const byGroup = new Map<string, number>();
    visits.forEach((visit, index) => {
        if (visit.type !== "session") return;
        if (!bySession.has(visit.sessionId)) bySession.set(visit.sessionId, index);
        if (!byGroup.has(visit.groupId)) byGroup.set(visit.groupId, index);
    });
    const order = new Map<WorkOffer, number>();
    for (const offer of offers) {
        let best = Infinity;
        for (const session of offer.sessions) best = Math.min(best, bySession.get(session) ?? best);
        for (const group of offer.groups) best = Math.min(best, byGroup.get(group) ?? best);
        order.set(offer, best);
    }
    return order;
}

/** Whether a piece of work is what the window is already showing. */
function workHere(offer: WorkOffer, context: CommandPaletteContext): boolean {
    return (
        (context.chatId !== undefined && offer.sessions.has(context.chatId)) ||
        (context.groupId !== undefined && offer.groups.has(context.groupId))
    );
}

/**
 * Work in the order the reader is most likely to open it: what the sidebar
 * on screen lists before anything it does not, then — for a typed query — the
 * better match, then what was opened most recently, then what changed last.
 */
function workRanked(
    offers: readonly WorkOffer[],
    context: CommandPaletteContext,
    rank: (offer: WorkOffer) => number | undefined,
    limit: number,
): Ranked[] {
    const visits = visitOrder(offers, context.visits);
    return offers
        .flatMap((offer) => {
            const match = rank(offer);
            return match === undefined ? [] : [{ offer, match, visit: visits.get(offer)! }];
        })
        .sort(
            (left, right) =>
                left.offer.tier - right.offer.tier ||
                left.match - right.match ||
                left.visit - right.visit ||
                right.offer.updatedAt - left.offer.updatedAt,
        )
        .slice(0, limit)
        .map((entry) => ({
            rank: entry.match,
            key: entry.offer.key,
            tier: entry.offer.tier,
            visit: entry.visit,
            updatedAt: entry.offer.updatedAt,
            row: entry.offer.row,
        }));
}

/**
 * The open workspace's files, so a file already open is one keystroke away.
 * Its chat tabs are work the palette already offers by name.
 */
function tabRows(input: CommandPaletteInput): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const groupId = input.groupId;
    if (groupId === undefined) return [];
    const rows: Ranked[] = [];
    for (const tab of input.tabs) {
        if (tab.kind === "session") continue;
        const name = tab.path.split("/").at(-1) ?? tab.path;
        const rank = rowRank(query, name, tab.path);
        if (rank === undefined) continue;
        rows.push({
            rank,
            key: `tab:${tab.id}`,
            updatedAt: 0,
            row: {
                kind: "command",
                id: `tab:${tab.id}`,
                title: name,
                meta: tab.path,
                metaOverflow: "start",
                glyph: { kind: "icon", name: tab.icon },
                command: {
                    kind: "fileOpen",
                    happyAgentId: input.happyAgentId,
                    groupId,
                    path: tab.path,
                    fileKind: tab.fileKind,
                },
            },
        });
    }
    return rows;
}

/**
 * The glyph an artifact wears for its type, from the house set: the palette's
 * lane holds one curated glyph, so the Artifacts page's own type glyphs are
 * matched to their nearest house name.
 */
export function artifactGlyph(type: HappyAgentArtifactType): IconName {
    switch (type) {
        case "markdown":
            return "doc";
        case "html":
            return "globe";
        case "image":
        case "image_series":
            return "image";
        case "video":
            return "play";
        case "model":
            return "model";
        case "document":
            return "files";
        case "rich_document":
            return "doc";
        case "todo":
            return "tasks";
        case "calendar":
            return "calendar";
        case "gen_ui":
            return "braces";
        case "unknown":
            return "package";
    }
}

/** A Surface's mark, as its sidebar row wears it: its picture, else its type's glyph. */
function surfaceGlyph(surface: HappyAgentSurface): CommandPaletteGlyph {
    return surface.image
        ? {
              kind: "avatar",
              initials: initialsOf(surface.name).slice(0, 1),
              imageUrl: surface.image.url,
          }
        : { kind: "icon", name: surfaceTypeIcon(surface.type) };
}

/**
 * What a typed query finds among the machine's Surfaces that have a page of
 * their own — vaults, while the desktop shows them.
 *
 * A Surface that only points at an artifact, a bot, or a task is left out: the
 * thing itself is already found under its own name. So is one this build
 * cannot show, or does not show. A Surface the reader has not joined is found too, below the
 * joined ones it matches as well as.
 */
function surfaceRows(input: CommandPaletteInput): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const shared: Ranked[] = [];
    const sources = input.surfaces;
    if (sources === undefined) return shared;
    // The key the server's own search gives it, which folds the two into one row.
    const prefix = sources.vaultsOnly ? "vault" : "surface";
    for (const surface of sources.surfaces) {
        const kind = surface.type.kind;
        if (kind === "artifact" || kind === "bot" || kind === "task" || kind === "unsupported")
            continue;
        if (!happyAgentSurfaceShown(surface.type)) continue;
        const joined = sources.joined.has(surface.id);
        const type = surfaceTypeLabel(surface.type);
        const rank = rowRank(query, surface.name, type);
        if (rank === undefined) continue;
        shared.push({
            rank,
            key: `${prefix}:${surface.id}`,
            tier: joined ? 0 : 1,
            updatedAt: surface.updatedAt,
            row: {
                kind: "command",
                id: `${prefix}:${surface.id}`,
                title: surface.name,
                meta: joined ? type : t().app.palette.typeNotJoined({ type }),
                glyph: surfaceGlyph(surface),
                command: {
                    kind: "surfaceOpen",
                    happyAgentId: input.happyAgentId,
                    surfaceId: surface.id,
                },
            },
        });
    }
    return shared;
}

/**
 * A channel's or direct message's face, as its sidebar row wears it: a direct
 * message with one other person, that person's photo or placeholder; any
 * other, its glyph.
 */
function messagingGlyph(
    channel: HappyMessagingSnapshot["channels"][number]["channel"],
    messaging: HappyMessagingSnapshot,
): CommandPaletteGlyph {
    const others = channel.dmUserIds?.filter((id) => id !== messaging.viewerId) ?? [];
    const other = channel.kind === "dm" && others.length === 1 ? others[0] : undefined;
    if (other !== undefined) {
        const person = messaging.people.get(other);
        return {
            kind: "avatar",
            initials: initialsOf(person?.name ?? ""),
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : { placeholderSeed: other }),
        };
    }
    if (channel.avatar)
        return {
            kind: "avatar",
            initials: "",
            imageUrl: channel.avatar.url,
            ...(channel.avatar.icon
                ? { imageTile: happyAgentEntityTile(channel.avatar.icon) }
                : {}),
        };
    return {
        kind: "icon",
        name: channel.kind === "dm" ? "users" : channel.visibility === "private" ? "lock" : "hash",
    };
}

function messagingRows(input: CommandPaletteInput): Ranked[] {
    const messaging = input.messaging;
    if (messaging?.status !== "ready") return [];
    const query = input.query.trim().toLowerCase();
    // What the reader hid from the sidebar is still theirs to find here.
    const entries = [...messaging.channels, ...messaging.dms, ...messaging.hidden];
    return entries.flatMap(({ channel }): Ranked[] => {
        const title = happyMessagingChannelTitle(channel, messaging.people, messaging.viewerId);
        const meta =
            channel.kind === "dm"
                ? t().app.palette.directMessage
                : channel.visibility === "private"
                  ? t().app.palette.privateChannel
                  : t().app.palette.channel;
        const rank = rowRank(query, title, meta, channel.topic, channel.name ?? "");
        if (rank === undefined) return [];
        const id = `messaging:${channel.id}`;
        return [
            {
                rank,
                key: id,
                updatedAt: channel.lastMessageAt ?? channel.updatedAt,
                row: {
                    kind: "command",
                    id,
                    title,
                    meta,
                    glyph: messagingGlyph(channel, messaging),
                    command: { kind: "messagingChannelOpen", channelId: channel.id },
                },
            },
        ];
    });
}

/** What a typed query finds among the artifacts the palette has read, by title. */
function artifactRows(input: CommandPaletteInput): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const rows: Ranked[] = [];
    for (const artifact of input.artifacts ?? []) {
        if (artifact.status !== "active") continue;
        const type = happyAgentArtifactTypeLabel(artifact.type);
        const rank = rowRank(query, artifact.title, type);
        if (rank === undefined) continue;
        rows.push({
            rank,
            // The Happy Agent's search finds a document by this key too, so
            // one found here by its title is not offered again for its words.
            key:
                artifact.type === "rich_document"
                    ? `document:${artifact.id}`
                    : `artifact:${artifact.id}`,
            updatedAt: artifact.updatedAt,
            row: {
                kind: "command",
                id: `artifact:${artifact.id}`,
                title: artifact.title,
                meta: type,
                glyph: { kind: "icon", name: artifactGlyph(artifact.type) },
                command: {
                    kind: "artifactOpen",
                    happyAgentId: input.happyAgentId,
                    artifactId: artifact.id,
                },
            },
        });
    }
    return rows;
}

/**
 * What a typed query finds by name among the automata and the Happy Spaces
 * this window already holds, under the keys the Happy Agent's search gives
 * them, so one it finds too is offered once.
 */
function automatonAndSpaceRows(input: CommandPaletteInput): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const rows: Ranked[] = [];
    for (const automaton of input.automata ?? []) {
        const meta = automaton.archived
            ? t().app.palette.automatonArchived
            : t().app.automata.automaton;
        const rank = rowRank(query, automaton.name, meta);
        if (rank === undefined) continue;
        rows.push({
            rank,
            key: `automaton:${automaton.id}`,
            tier: automaton.archived ? 1 : 0,
            updatedAt: automaton.updatedAt,
            row: {
                kind: "command",
                id: `automaton:${automaton.id}`,
                title: automaton.name,
                meta,
                glyph: {
                    kind: "avatar",
                    initials: initialsOf(automaton.name),
                    ...(automaton.imageUrl
                        ? {
                              imageUrl: automaton.imageUrl,
                              ...(automaton.imageTile ? { imageTile: automaton.imageTile } : {}),
                          }
                        : { placeholderSeed: automaton.id }),
                },
                command: {
                    kind: "automatonOpen",
                    happyAgentId: input.happyAgentId,
                    automatonId: automaton.id,
                },
            },
        });
    }
    for (const space of input.spaces ?? []) {
        const rank = rowRank(query, space.title, t().app.spaces.space);
        if (rank === undefined) continue;
        rows.push({
            rank,
            key: `space:${space.id}`,
            updatedAt: 0,
            row: {
                kind: "command",
                id: `space:${space.id}`,
                title: space.title,
                meta: t().app.spaces.space,
                glyph: space.imageUrl
                    ? {
                          kind: "avatar",
                          initials: "",
                          imageUrl: space.imageUrl,
                          ...(space.imageTile ? { imageTile: space.imageTile } : {}),
                      }
                    : { kind: "icon", name: "space" },
                command: {
                    kind: "spaceOpen",
                    happyAgentId: input.happyAgentId,
                    spaceId: space.id,
                    preview: space.preview,
                },
            },
        });
    }
    return rows;
}

/** The four settings the palette answers in place, as their own settings rows. */
function settingRows(input: CommandPaletteInput): CommandPaletteSettingRow[] {
    const words = t().app.palette;
    const scrollbars = scrollbarSegments();
    const linkOpens = linkOpenSegments();
    const themes = [
        ...themeSegments().filter((segment) => input.themeModes?.includes(segment.value) ?? true),
        ...(input.themes ?? []).map((theme) => ({ value: theme.mode, label: theme.label })),
    ];
    const themeIndex = themes.findIndex((segment) => segment.value === input.themeMode);
    const scrollbarIndex = scrollbars.findIndex(
        (segment) => segment.value === input.scrollbarVisibility,
    );
    const linkOpenIndex = linkOpens.findIndex(
        (segment) => segment.value === input.linkOpenPlacement,
    );
    return [
        {
            kind: "setting",
            setting: "themeMode",
            id: "setting:theme",
            icon: "sun",
            label: words.theme,
            description: words.themeDescription,
            controlId: "happy-agent-palette-theme",
            control: {
                kind: "segmented",
                value: input.themeMode,
                segments: themes,
                next: themes[(themeIndex + 1) % themes.length].value,
            },
        },
        {
            kind: "setting",
            setting: "scrollbarVisibility",
            id: "setting:scrollbars",
            icon: "settings",
            label: words.scrollbars,
            description: words.scrollbarsDescription,
            controlId: "happy-agent-palette-scrollbars",
            control: {
                kind: "segmented",
                value: input.scrollbarVisibility,
                segments: scrollbars,
                next: scrollbars[(scrollbarIndex + 1) % scrollbars.length].value,
            },
        },
        {
            kind: "setting",
            setting: "linkOpenPlacement",
            id: "setting:link-open",
            icon: "globe",
            label: words.openLinksIn,
            description: words.openLinksInDescription,
            controlId: "happy-agent-palette-link-open",
            control: {
                kind: "segmented",
                value: input.linkOpenPlacement,
                segments: linkOpens,
                next: linkOpens[(linkOpenIndex + 1) % linkOpens.length].value,
            },
        },
        {
            kind: "setting",
            setting: "titleShimmer",
            id: "setting:title-shimmer",
            icon: "zap",
            label: words.titleShimmer,
            description: words.titleShimmerDescription,
            controlId: "happy-agent-palette-title-shimmer",
            control: {
                kind: "switch",
                checked: input.titleShimmerEnabled,
                next: !input.titleShimmerEnabled,
            },
        },
    ];
}

/**
 * Where in the settings window each of the four answerable settings is found.
 *
 * A reader looking for the theme may well type the section they remember it
 * being under rather than its name, so every settings row answers to its own
 * section as well — behind its label and description, which is why the words
 * are stated here rather than folded into either.
 */
function settingsInlineSections(): Record<CommandPaletteSettingRow["setting"], string> {
    const words = t().app.palette;
    return {
        linkOpenPlacement: words.sectionLinks,
        scrollbarVisibility: words.sectionAppearance,
        themeMode: words.sectionAppearance,
        titleShimmer: words.sectionAppearance,
    };
}

/** Settings the palette can change in place, then the pages it can only open. */
function settingsSectionRows(input: CommandPaletteInput): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const rows: Ranked[] = [];
    const inlineSections = settingsInlineSections();
    for (const row of settingRows(input)) {
        const rank = rowRank(query, row.label, row.description, inlineSections[row.setting]);
        if (rank === undefined) continue;
        rows.push({ rank, updatedAt: 0, row });
    }
    for (const jump of settingsJumps()) {
        if (!happyAgentSettingsCategoryAvailable(jump.section, input.happyCloud === true)) continue;
        // The section the row leads to is searchable too: "general" has to
        // reach the rows that live under General, not only the page itself.
        const keywords =
            input.happyCloud && jump.section === "account"
                ? t().app.palette.settings.accountCloudKeywords
                : jump.keywords;
        const rank = rowRank(query, jump.title, jump.sectionLabel, keywords);
        if (rank === undefined) continue;
        rows.push({
            rank,
            updatedAt: 0,
            row: {
                kind: "command",
                id: jump.id,
                title: jump.title,
                glyph: { kind: "icon", name: jump.icon },
                command: { kind: "settingsSectionOpen", section: jump.section },
            },
        });
    }
    return rows;
}

/** One of the places a New Tab's Go to opens instead of starting anything: a page search finds. */
export type CommandPalettePlace = HappyAgentSearchPageId;

/**
 * The New Tab's Go to, in its order, with the words and marks its cards wear.
 * The Happy Agent's search finds the same places as its pages, which the
 * palette draws by these words and marks.
 */
export function commandPalettePlaces(): readonly {
    readonly place: CommandPalettePlace;
    readonly label: string;
    readonly detail: string;
    readonly icon: IconName;
    readonly animation: LottieSceneName;
}[] {
    const words = t().app;
    return [
        {
            place: "spaces",
            label: words.spaces.spaces,
            detail: words.newTabFlow.spacesDetail,
            icon: "space",
            animation: "magic-wand",
        },
        {
            place: "plugins",
            label: words.newTabFlow.pluginsLabel,
            detail: words.newTabFlow.pluginsDetail,
            icon: "plugin",
            animation: "sparkles",
        },
        {
            place: "automations",
            label: words.automata.automations,
            detail: words.newTabFlow.automationsDetail,
            icon: "zap",
            animation: "owl",
        },
        {
            place: "widgets",
            label: words.widgetsHost.rowLabel,
            detail: words.newTabFlow.widgetsDetail,
            icon: "widget",
            animation: "tickets",
        },
        {
            place: "artifacts",
            label: words.rows.artifacts,
            detail: words.newTabFlow.artifactsDetail,
            icon: "doc",
            animation: "cloud-variation",
        },
        {
            place: "activity",
            label: words.rows.activity,
            detail: words.newTabFlow.activityDetail,
            icon: "feed",
            animation: "llama",
        },
        {
            place: "handbook",
            label: words.handbook.handbook,
            detail: words.newTabFlow.handbookDetail,
            icon: "book",
            animation: "seedling",
        },
        {
            place: "memory",
            label: words.rows.memory,
            detail: words.newTabFlow.memoryDetail,
            icon: "memory",
            animation: "tree",
        },
        {
            place: "files",
            label: words.rows.files,
            detail: words.newTabFlow.filesDetail,
            icon: "vault",
            animation: "closed-lock",
        },
        {
            place: "quests",
            label: words.quests.quests,
            detail: words.newTabFlow.questsDetail,
            icon: "folder",
            animation: "party",
        },
    ];
}

/** The row that applies a downloaded update, offered only when one is waiting. */
function updateRow(context: CommandPaletteContext): CommandPaletteCommandRow | undefined {
    const update = context.updateReady;
    if (!update) return undefined;
    return {
        kind: "command",
        id: "action:update",
        title: t().app.palette.updateHappy,
        meta: update.version
            ? t().app.palette.version({ version: update.version })
            : update.action === "restart"
              ? t().app.palette.restartToFinish
              : t().app.palette.reloadToFinish,
        // The same mark the sidebar footer gives a waiting update, so the news
        // reads the same wherever this window offers it.
        glyph: { kind: "emphasis", emphasis: "update" },
        command: { kind: "updateApply" },
    };
}

/** One thing the window can do, with the words it answers to beyond its title. */
interface ActionOffer {
    readonly row: CommandPaletteCommandRow;
    /** What a reader might call the act instead: "fold" for hiding the sidebar. */
    readonly keywords?: string;
}

/**
 * The things the window can do from anywhere, each with the chord that does
 * the same outside the palette. They are found by typing rather than listed on
 * an empty palette: the palette is a search, and its actions are answers to it.
 * The update joins them only under a typed query:
 * the empty palette already gives it the top row, and offering it twice would
 * be the palette shouting.
 */
function actionOffers(
    context: CommandPaletteContext,
    update?: CommandPaletteCommandRow,
): ActionOffer[] {
    const offers: ActionOffer[] = [];
    const words = t().app.palette;
    if (context.sessionCreateAvailable)
        offers.push({
            row: {
                kind: "command",
                id: "action:session-create",
                title: words.newChat,
                glyph: { kind: "icon", name: "plus" },
                shortcut: APP_SHORTCUTS.sessionCreate,
                command: { kind: "sessionCreate" },
            },
            keywords: words.newChatKeywords,
        });
    if (context.taskCreateAvailable)
        offers.push({
            row: {
                kind: "command",
                id: "action:task-create",
                title: t().app.newTabFlow.title,
                glyph: { kind: "icon", name: "tasks" },
                shortcut: APP_SHORTCUTS.taskCreate,
                command: { kind: "taskCreate" },
            },
            keywords: t().app.newTabFlow.keywords,
        });
    if (context.botCreateAvailable)
        offers.push({
            row: {
                kind: "command",
                id: "action:bot-create",
                title: t().app.view.newBot,
                glyph: { kind: "icon", name: "plus" },
                command: { kind: "botCreate" },
            },
            keywords: t().app.view.bots,
        });
    if (context.workspaceCreateAvailable)
        offers.push({
            row: {
                kind: "command",
                id: "action:workspace-create",
                title: words.newWorkspace,
                glyph: { kind: "icon", name: "branch" },
                command: { kind: "workspaceCreate" },
            },
            keywords: words.newWorkspaceKeywords,
        });
    // The shell's own words for its toggles, so the row reads as the button.
    const sidebar = context.sidebar;
    if (sidebar)
        offers.push({
            row: {
                kind: "command",
                id: "action:sidebar-toggle",
                title: sidebar.hidden ? words.showSidebar : words.hideSidebar,
                glyph: {
                    kind: "icon",
                    name: sidebar.hidden ? "sidebar-expand" : "sidebar-collapse",
                },
                shortcut: APP_SHORTCUTS.sidebarToggle,
                command: { kind: "sidebarHiddenUpdate", hidden: !sidebar.hidden },
            },
            keywords: words.sidebarKeywords,
        });
    const panel = context.panel;
    if (panel)
        offers.push({
            row: {
                kind: "command",
                id: "action:panel-toggle",
                title: panel.open ? words.hidePanel : words.showPanel,
                glyph: { kind: "icon", name: panel.open ? "panel-collapse" : "panel-expand" },
                shortcut: APP_SHORTCUTS.panelToggle,
                command: { kind: "panelToggle" },
            },
            keywords: words.panelKeywords,
        });
    offers.push({
        row: {
            kind: "command",
            id: "action:settings",
            title: words.openSettings,
            glyph: { kind: "icon", name: "settings" },
            shortcut: APP_SHORTCUTS.settingsOpen,
            command: { kind: "settingsOpen" },
        },
        keywords: words.settingsKeywords,
    });
    if (update) offers.push({ row: update, keywords: words.updateKeywords });
    return offers;
}

/**
 * What the empty palette offers: the update if one is waiting, then the places
 * the reader visited last — chats, tasks and artifacts, newest first, as this
 * machine remembers opening them. Nothing is suggested that was not visited:
 * the list is the reader's own trail, not a guess at what matters. Projects,
 * worktrees and files are left to a typed query, and so is what the window is
 * already showing, because the row Enter would run should go somewhere.
 *
 * A machine with no trail yet would leave the palette blank, so it offers the
 * window's actions instead.
 */
export function commandPaletteSuggestionSections(
    context: CommandPaletteContext,
): CommandPaletteSection[] {
    const recent = recentRows(context);
    const update = updateRow(context);
    return [
        ...(update ? [{ id: "update" as const, rows: [update] }] : []),
        recent.length > 0
            ? { id: "recent" as const, label: t().app.palette.recent, rows: recent }
            : {
                  id: "actions" as const,
                  label: t().app.palette.actions,
                  rows: actionOffers(context).map((offer) => offer.row),
              },
    ];
}

/**
 * The places the reader visited last, each once, in the order they were
 * visited. A chat's visit is its conversation's row: a subtask's chat counts as
 * its task, as it does everywhere the palette lists work. A visit to something
 * this machine no longer lists, or to an artifact that is gone, is skipped. An
 * artifact whose title is still being read keeps its place under a plain name,
 * so its title arriving never moves a row.
 */
function recentRows(context: CommandPaletteContext): CommandPaletteCommandRow[] {
    const bySession = new Map<string, WorkOffer>();
    for (const offer of workOffers(context)) {
        if (!offer.key.startsWith("agent:")) continue;
        for (const session of offer.sessions)
            if (!bySession.has(session)) bySession.set(session, offer);
    }
    const rows: CommandPaletteCommandRow[] = [];
    const placed = new Set<string>();
    for (const visit of context.visits) {
        if (rows.length === RECENT_LIMIT) break;
        if (visit.type === "session") {
            const offer = bySession.get(visit.sessionId);
            if (offer === undefined || placed.has(offer.key) || workHere(offer, context)) continue;
            placed.add(offer.key);
            rows.push(
                visit.visitedAt === undefined
                    ? offer.row
                    : { ...offer.row, visitedAt: visit.visitedAt },
            );
            continue;
        }
        if (visit.type !== "artifact") continue;
        const key = `artifact:${visit.artifactId}`;
        if (placed.has(key)) continue;
        const title = context.artifactTitles?.get(visit.artifactId);
        if (title?.type === "missing" || (title?.type === "ready" && title.status === "deleted"))
            continue;
        placed.add(key);
        const type = title?.type === "ready" ? title.artifactType : "unknown";
        rows.push({
            kind: "command",
            id: key,
            title: title?.type === "ready" ? title.title : t().app.attachments.artifact,
            meta:
                title?.type === "ready"
                    ? happyAgentArtifactTypeLabel(type)
                    : t().app.attachments.artifact,
            glyph: { kind: "icon", name: artifactGlyph(type) },
            ...(visit.visitedAt === undefined ? {} : { visitedAt: visit.visitedAt }),
            command: {
                kind: "artifactOpen",
                happyAgentId: context.happyAgentId,
                artifactId: visit.artifactId,
            },
        });
    }
    return rows;
}

/** How many rows the palette's own answer shows. */
const FOUND_LIMIT = 12;

/**
 * What a typed query finds among the snapshots this window holds, best first:
 * live work, the open workspace's files, artifacts, and shared Surfaces,
 * each with its search key. The better match
 * comes first whatever it is; among equals, what the sidebar lists or the
 * reader joined, then what they opened last, then what changed last.
 */
function localFound(input: CommandPaletteInput, offers: readonly WorkOffer[]): Ranked[] {
    const query = input.query.trim().toLowerCase();
    const work = workRanked(
        offers.filter((offer) => offer.tier < 2),
        input,
        (offer) => rowRank(query, offer.row.title, ...offer.keywords),
        Infinity,
    );
    return [
        ...work,
        ...tabRows(input),
        ...artifactRows(input),
        ...automatonAndSpaceRows(input),
        ...surfaceRows(input),
        ...messagingRows(input),
        ...questsPageRows(input),
    ]
        .sort(
            (left, right) =>
                left.rank - right.rank ||
                (left.tier ?? 0) - (right.tier ?? 0) ||
                (left.visit ?? Infinity) - (right.visit ?? Infinity) ||
                right.updatedAt - left.updatedAt,
        )
        .slice(0, FOUND_LIMIT);
}

/** One of the app's pages as a row, under the key the Happy Agent's search gives it. */
function pageRow(page: CommandPalettePlace): CommandPaletteCommandRow | undefined {
    const place = commandPalettePlaces().find((entry) => entry.place === page);
    if (place === undefined) return undefined;
    return {
        kind: "command",
        id: `page:${page}`,
        title: place.label,
        meta: place.detail,
        glyph: { kind: "icon", name: place.icon },
        command: { kind: "placeOpen", place: page },
    };
}

/**
 * The Quests page, found by its name here: the Happy Agent's search does not
 * list it among its pages. One that does is the same row, by its key.
 */
function questsPageRows(input: CommandPaletteInput): Ranked[] {
    const row = input.places?.has("quests") ? pageRow("quests") : undefined;
    const rank = row && rowRank(input.query.trim().toLowerCase(), row.title);
    return row === undefined || rank === undefined
        ? []
        : [{ row, key: row.id, rank, updatedAt: 0 }];
}

/**
 * What this window found, with the app's pages the Happy Agent found fused in
 * by the search API's own rule: each scores by its local position and its
 * remote rank, so a page the Happy Agent ranks first leads the answer.
 */
function pagesFused(input: CommandPaletteInput, local: readonly Ranked[]): Ranked[] {
    const pages = (input.remote ?? []).flatMap((hit) => {
        if (hit.type !== "page") return [];
        const found = remoteRow(hit, input);
        if (found === undefined) return [];
        // The Happy Agent found it by its name.
        const entry: Ranked = { row: found.row, key: hit.key, rank: 0, updatedAt: 0 };
        return [{ key: hit.key, rank: hit.rank, entry }];
    });
    if (pages.length === 0) return [...local];
    return fuseSearchResults(
        pages,
        local.map((entry, index) => ({ key: entry.key ?? `local:${String(index)}`, entry })),
    )
        .map((result) => result.entry)
        .slice(0, FOUND_LIMIT);
}

/**
 * A found row, with the text a content match was found in when the Happy
 * Agent says, which is then the row's second line.
 */
interface FoundRow {
    readonly row: CommandPaletteCommandRow;
    readonly snippet?: string;
}

/** A row the Happy Agent found by its text, saying the words where its second line was. */
function snippetShown(found: FoundRow): FoundRow {
    return found.snippet === undefined
        ? found
        : { ...found, row: { ...found.row, meta: found.snippet } };
}

const ARTIFACT_TYPES: ReadonlySet<string> = new Set<HappyAgentArtifactType>([
    "markdown",
    "html",
    "image",
    "image_series",
    "video",
    "model",
    "document",
    "rich_document",
    "todo",
    "calendar",
    "gen_ui",
    "unknown",
]);

/** The artifact type the Happy Agent named, or `unknown` for one this build does not know. */
function artifactTypeOf(type: string): HappyAgentArtifactType {
    return ARTIFACT_TYPES.has(type) ? (type as HappyAgentArtifactType) : "unknown";
}

/** A calendar event's next day, as a row's second line says it. */
function eventDayText(start: number, allDay: boolean): string {
    return allDay
        ? formatDate(start, { month: "short", day: "numeric" })
        : formatDate(start, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** A hit about a conversation or a checkout, which is shown as the work this window lists. */
type WorkHit = Extract<
    HappyAgentSearchHit,
    { type: "agent" | "message" | "project" | "workspace" | "task" | "bot" }
>;

/** The link to an agent's conversation, or to one message in it. */
function agentLink(agentId: string, messageId?: string): string {
    return messageId === undefined
        ? `happy://agents/${agentId}`
        : happyMessageLinkFormat({ kind: "agent", agentId, messageId });
}

/**
 * A conversation the Happy Agent found that this window lists no row for — a
 * task the reader left, a subtask of a task they are not in, a bot they hid
 * from every list — as a row of its own that opens it by its link.
 */
function workHitRow(hit: WorkHit, input: CommandPaletteInput): FoundRow | undefined {
    const happyAgentId = input.happyAgentId;
    const open = (agentId: string, messageId?: string): CommandPaletteCommand => ({
        kind: "happyLinkOpen",
        happyAgentId,
        url: agentLink(agentId, messageId),
    });
    const words = t().app.palette;
    switch (hit.type) {
        case "task": {
            const held = happyAgentTaskContentRead(hit.about);
            const content = held && TASK_CONTENT_KINDS[held.kind];
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.title || words.untitledTask,
                    meta: hit.draft
                        ? words.taskDraft
                        : hit.archived
                          ? words.taskArchived
                          : hit.left
                            ? words.taskLeft
                            : hit.joined
                              ? taskKindText(content)
                              : words.taskNotJoinedShort,
                    glyph: hit.avatar
                        ? {
                              kind: "avatar",
                              initials: "",
                              imageUrl: hit.avatar.url,
                              ...(hit.avatar.icon
                                  ? { imageTile: happyAgentEntityTile(hit.avatar.icon) }
                                  : {}),
                          }
                        : { kind: "icon", name: content?.icon ?? "tasks" },
                    command: open(hit.agentId),
                },
            };
        }
        case "bot":
            if (hit.agentId === null)
                return input.botOpenable && !hit.archived
                    ? {
                          row: {
                              kind: "command",
                              id: hit.key,
                              title: hit.name,
                              meta: words.botUsername({ username: hit.username }),
                              glyph: {
                                  kind: "avatar",
                                  initials: initialsOf(hit.name),
                                  placeholderSeed: hit.botId,
                              },
                              command: { kind: "botOpen", happyAgentId, botId: hit.botId },
                          },
                      }
                    : undefined;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: hit.archived
                        ? words.botArchived
                        : words.botUsername({ username: hit.username }),
                    glyph: {
                        kind: "avatar",
                        initials: initialsOf(hit.name),
                        placeholderSeed: hit.botId,
                    },
                    command: open(hit.agentId),
                },
            };
        case "agent":
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.title || t().app.references.untitled,
                    meta:
                        hit.kind === "subtask"
                            ? t().app.activity.subtask
                            : hit.kind === "bot"
                              ? t().app.activity.bot
                              : words.chat,
                    glyph: { kind: "icon", name: hit.kind === "subtask" ? "branch" : "chat" },
                    command: open(hit.agentId),
                },
            };
        case "message":
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.snippet,
                    meta: hit.role === "agent" ? words.messageFromAgent : words.message,
                    glyph: { kind: "icon", name: "chat" },
                    // At the message where the server reads around one; else the chat.
                    command: input.messageReveal
                        ? open(hit.agentId, hit.messageId)
                        : open(hit.agentId),
                },
            };
        case "project":
        case "workspace":
            return undefined;
    }
}

/**
 * One thing the Happy Agent found that has a row of its own here — a file, a
 * document, a todo, an event, an artifact, a Surface, a person. What the
 * desktop has nowhere to open is left out: a skill, or a person outside Happy
 * Cloud.
 */
function remoteRow(
    hit: Exclude<HappyAgentSearchHit, WorkHit>,
    input: CommandPaletteInput,
): FoundRow | undefined {
    const happyAgentId = input.happyAgentId;
    const surfaceOf = (surfaceId: string) =>
        input.surfaces?.surfaces.find((surface) => surface.id === surfaceId);
    const artifactTitle = (artifactId: string) =>
        input.artifacts?.find((artifact) => artifact.id === artifactId)?.title;
    const artifactOpen = (artifactId: string): CommandPaletteCommand => ({
        kind: "artifactOpen",
        happyAgentId,
        artifactId,
    });
    const snippet = (text: string | null) => (text === null ? {} : { snippet: text });
    const words = t().app.palette;
    switch (hit.type) {
        case "page": {
            // A page this window cannot open is not offered.
            if (!input.places?.has(hit.pageId)) return undefined;
            const row = pageRow(hit.pageId);
            return row && { row };
        }
        case "vault_file":
        case "vault_folder": {
            // On Happy Cloud the list says which vaults the reader may still read.
            if (input.surfaces?.vaultsOnly && !surfaceOf(hit.surfaceId)) return undefined;
            const vault = surfaceOf(hit.surfaceId)?.name;
            const path = happyAgentVaultPathShown(hit.path, input.surfaces?.vaultsOnly);
            const where = vault === undefined ? path : `${vault} · ${path}`;
            const itemId = hit.type === "vault_file" ? hit.fileId : hit.folderId;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: happyAgentVaultNameShown(hit.name, input.surfaces?.vaultsOnly),
                    meta: where,
                    glyph: {
                        kind: "icon",
                        name:
                            hit.type === "vault_folder"
                                ? "files"
                                : hit.kind === "artifact" && !input.surfaces?.vaultsOnly
                                  ? "globe"
                                  : "doc",
                    },
                    command: {
                        kind: "vaultItemOpen",
                        happyAgentId,
                        surfaceId: hit.surfaceId,
                        itemId,
                    },
                },
                ...(hit.type === "vault_file" && hit.match === "content"
                    ? snippet(hit.snippet)
                    : {}),
            };
        }
        case "document":
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: t().app.attachments.document,
                    glyph: { kind: "icon", name: "doc" },
                    command: artifactOpen(hit.artifactId),
                },
                ...(hit.match === "content" ? snippet(hit.snippet) : {}),
            };
        case "todo": {
            const list = artifactTitle(hit.artifactId);
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.text,
                    meta: [hit.status === "completed" ? words.done : undefined, list]
                        .filter((part) => part !== undefined)
                        .join(" · "),
                    glyph: { kind: "icon", name: "check" },
                    command: artifactOpen(hit.artifactId),
                },
            };
        }
        case "calendar_event": {
            const calendar = artifactTitle(hit.artifactId);
            const day = eventDayText(hit.start, hit.allDay);
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.title,
                    meta: calendar === undefined ? day : `${calendar} · ${day}`,
                    glyph: { kind: "icon", name: "calendar" },
                    command: artifactOpen(hit.artifactId),
                },
                ...(hit.match === "content" ? snippet(hit.snippet) : {}),
            };
        }
        // A person opens their profile, which only Happy Cloud has.
        case "user":
            if (!input.happyCloud) return undefined;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: words.person,
                    glyph: {
                        kind: "avatar",
                        initials: initialsOf(hit.name),
                        ...(hit.imageUrl === undefined
                            ? { placeholderSeed: hit.userId }
                            : { imageUrl: hit.imageUrl }),
                    },
                    command: { kind: "userProfileOpen", happyAgentId, userId: hit.userId },
                },
            };
        // The desktop has no page of its own for a skill, so none is offered.
        case "skill":
            return undefined;
        case "space": {
            // One this window opened wears the icon its sidebar row does.
            const opened = input.spaces?.find((space) => space.id === hit.spaceId);
            const imageUrl = opened?.imageUrl;
            const imageTile = opened?.imageTile;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.title,
                    meta:
                        hit.publishedVersion === null
                            ? words.spaceDraft
                            : hit.joined
                              ? words.spaceJoined
                              : t().app.spaces.space,
                    glyph: imageUrl
                        ? {
                              kind: "avatar",
                              initials: "",
                              imageUrl,
                              ...(imageTile ? { imageTile } : {}),
                          }
                        : { kind: "icon", name: "space" },
                    command: {
                        kind: "spaceOpen",
                        happyAgentId,
                        spaceId: hit.spaceId,
                        preview: hit.publishedVersion === null,
                    },
                },
            };
        }
        case "artifact": {
            const type = artifactTypeOf(hit.artifactType);
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.title,
                    meta: happyAgentArtifactTypeLabel(type),
                    glyph: { kind: "icon", name: artifactGlyph(type) },
                    command: { kind: "artifactOpen", happyAgentId, artifactId: hit.artifactId },
                },
                ...(hit.match === "content" ? snippet(hit.snippet) : {}),
            };
        }
        case "automaton":
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: hit.archived
                        ? t().app.palette.automatonArchived
                        : t().app.automata.automaton,
                    glyph: {
                        kind: "avatar",
                        initials: initialsOf(hit.name),
                        placeholderSeed: hit.automatonId,
                    },
                    command: { kind: "automatonOpen", happyAgentId, automatonId: hit.automatonId },
                },
            };
        // An archived channel has no page to open on, so none is offered.
        case "channel_message":
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.snippet,
                    meta: words.message,
                    glyph: { kind: "icon", name: "hash" },
                    command: {
                        kind: "messagingChannelOpen",
                        channelId: hit.channelId,
                        messageId: hit.messageId,
                    },
                },
            };
        case "channel": {
            if (hit.archived) return undefined;
            // One the reader is in wears the face its sidebar row does.
            const messaging = input.messaging?.status === "ready" ? input.messaging : undefined;
            const known = messaging
                ? [...messaging.channels, ...messaging.dms, ...messaging.hidden].find(
                      (entry) => entry.channel.id === hit.channelId,
                  )
                : undefined;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.kind === "dm" ? hit.name : `#${hit.name}`,
                    meta: [
                        hit.kind === "dm" ? words.directMessage : words.channel,
                        hit.joined ? undefined : words.notJoined,
                    ]
                        .filter((part) => part !== undefined)
                        .join(" · "),
                    glyph:
                        known && messaging
                            ? messagingGlyph(known.channel, messaging)
                            : { kind: "icon", name: hit.kind === "dm" ? "users" : "hash" },
                    command: {
                        kind: "messagingChannelOpen",
                        channelId: hit.channelId as HappyMessagingChannelId,
                    },
                },
            };
        }
        case "vault": {
            const vault = surfaceOf(hit.surfaceId);
            if (input.surfaces?.vaultsOnly && !vault) return undefined;
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: surfaceTypeLabel({ kind: "vault" }),
                    glyph: vault ? surfaceGlyph(vault) : { kind: "icon", name: "vault" },
                    command: { kind: "surfaceOpen", happyAgentId, surfaceId: hit.surfaceId },
                },
            };
        }
        case "surface": {
            const surface = surfaceOf(hit.surfaceId);
            return {
                row: {
                    kind: "command",
                    id: hit.key,
                    title: hit.name,
                    meta: surface ? surfaceTypeLabel(surface.type) : words.shared,
                    glyph: surface ? surfaceGlyph(surface) : { kind: "icon", name: "list" },
                    command: { kind: "surfaceOpen", happyAgentId, surfaceId: hit.surfaceId },
                },
            };
        }
    }
}

/** Whether a hit names a conversation or a checkout. */
function workHit(hit: HappyAgentSearchHit): hit is WorkHit {
    return (
        hit.type === "agent" ||
        hit.type === "message" ||
        hit.type === "project" ||
        hit.type === "workspace" ||
        hit.type === "task" ||
        hit.type === "bot"
    );
}

/** Whether the Happy Agent found a thing by the words inside it rather than by its name. */
function contentHit(hit: HappyAgentSearchHit): boolean {
    return "match" in hit && hit.match === "content";
}

/**
 * What the Happy Agent's search adds to what this window found on its own.
 *
 * It arrives after the window's own answer is already on screen, so it never
 * goes into that answer: everything it adds is placed below every row already
 * shown, and a row the reader is looking at or has highlighted stays where it
 * is. Its additions are of two kinds, in two sections:
 *
 * - `more`: things found by name that the window's own answer did not list —
 *   a vault file, a calendar event, a project the window matched differently.
 * - `mentions`: things found by the words inside them, one row per chat
 *   however many of its messages matched, showing where the words are and,
 *   when the Happy Agent counts them, how many messages matched.
 *
 * Conversations count only as the work the palette already offers: a
 * subtask's chat is its task's row, and a sub-agent's chat is the row of the
 * chat that started it, when the Happy Agent names that chat. A chat the
 * window does not list and that names no listed parent — one in a workspace
 * it cannot open, or a sub-agent from a Happy Agent too old to name its
 * parent — is left out. Anything already shown above, or over (an archived
 * task, a closed session), is left out too, so each thing is offered once.
 */
function remoteSections(
    input: CommandPaletteInput,
    offers: readonly WorkOffer[],
    shown: ReadonlySet<string>,
    limit: number = SECTION_LIMIT,
): { readonly more: CommandPaletteCommandRow[]; readonly mentions: CommandPaletteCommandRow[] } {
    const more: CommandPaletteCommandRow[] = [];
    const mentions: CommandPaletteCommandRow[] = [];
    if (input.remote === undefined) return { more, mentions };
    const bySession = new Map<string, WorkOffer>();
    const byKey = new Map<string, WorkOffer>();
    for (const offer of offers) {
        byKey.set(offer.key, offer);
        for (const session of offer.sessions)
            if (!bySession.has(session)) bySession.set(session, offer);
    }
    /** The row this window lists for a conversation the Happy Agent found, archived or not. */
    const listedOf = (hit: WorkHit): WorkOffer | undefined => {
        switch (hit.type) {
            case "agent":
            case "message":
                return (
                    bySession.get(hit.agentId) ??
                    (hit.parentAgentId === undefined ? undefined : bySession.get(hit.parentAgentId))
                );
            case "task":
                return bySession.get(hit.agentId);
            case "bot":
                return hit.agentId === null ? undefined : bySession.get(hit.agentId);
            case "project":
            case "workspace":
                return byKey.get(hit.key);
        }
    };
    const workOf = (hit: WorkHit): WorkOffer | undefined => {
        if (hit.type !== "message" && hit.archived) return undefined;
        const offer = listedOf(hit);
        return offer === undefined || offer.tier === 2 ? undefined : offer;
    };
    // One thing found under several keys, as an artifact or a channel the
    // window lists as its own row, is offered once.
    const keysOf = (hit: HappyAgentSearchHit): readonly string[] => {
        switch (hit.type) {
            case "channel":
                return [hit.key, `messaging:${hit.channelId}`];
            case "artifact":
            case "document":
                return [hit.key, `artifact:${hit.artifactId}`, `document:${hit.artifactId}`];
            default:
                return [hit.key];
        }
    };
    // How many messages matched in all the chats one row stands for: its own
    // and the sub-agents folded into it, each counted once, as the Happy Agent
    // counted them. Absent when it counted none of them.
    const matches = new Map<string, Map<string, number>>();
    for (const hit of input.remote) {
        if (hit.type !== "message" || hit.agentMatchCount === undefined) continue;
        const offer = workOf(hit);
        if (offer === undefined) continue;
        let chats = matches.get(offer.key);
        if (chats === undefined) matches.set(offer.key, (chats = new Map()));
        chats.set(hit.agentId, hit.agentMatchCount);
    }
    const matchesText = (offer: WorkOffer): string | undefined => {
        const chats = matches.get(offer.key);
        if (chats === undefined) return undefined;
        let total = 0;
        for (const count of chats.values()) total += count;
        return total > 1 ? `${String(total)} matches` : undefined;
    };
    const placed = new Set(shown);
    const hits = [...input.remote].sort((left, right) => left.rank - right.rank);
    // Names first, so a chat found both by its title and by its messages is
    // the one row its title found.
    for (const hit of hits) {
        if (more.length === limit) break;
        if (hit.type === "message" || contentHit(hit)) continue;
        if (workHit(hit)) {
            const offer = workOf(hit);
            if (offer === undefined) {
                // Nothing this window lists: offered on its own, opened by its link.
                if (!input.remoteOpenable || listedOf(hit) !== undefined || placed.has(hit.key))
                    continue;
                const found = workHitRow(hit, input);
                if (found === undefined) continue;
                placed.add(hit.key);
                more.push(found.row);
                continue;
            }
            if (placed.has(offer.key)) continue;
            placed.add(offer.key);
            more.push(offer.row);
            continue;
        }
        const keys = keysOf(hit);
        if (keys.some((key) => placed.has(key))) continue;
        const found = remoteRow(hit, input);
        if (found === undefined) continue;
        for (const key of keys) placed.add(key);
        more.push(found.row);
    }
    for (const hit of hits) {
        if (mentions.length === limit) break;
        if (hit.type === "message") {
            const offer = workOf(hit);
            if (offer === undefined) {
                // A chat this window does not list: its best message, on its own.
                const chat = `agent:${hit.agentId}`;
                if (!input.remoteOpenable || listedOf(hit) !== undefined || placed.has(chat))
                    continue;
                const found = workHitRow(hit, input);
                if (found === undefined) continue;
                placed.add(chat);
                mentions.push({ ...found.row, id: `mention:${chat}` });
                continue;
            }
            if (placed.has(offer.key)) continue;
            placed.add(offer.key);
            mentions.push({
                ...offer.row,
                id: `mention:${offer.key}`,
                // It opens at the best message found in it, marked.
                ...(input.messageReveal
                    ? {
                          command: {
                              kind: "happyLinkOpen" as const,
                              happyAgentId: input.happyAgentId,
                              url: agentLink(hit.agentId, hit.messageId),
                          },
                      }
                    : {}),
                // The chat is what opens; where it lives, how much of it
                // matched, and the words found in it are what tell two chats
                // of the same name apart.
                meta: [offer.row.meta, matchesText(offer), hit.snippet]
                    .filter((part) => part)
                    .join(" · "),
                metaOverflow: undefined,
            });
            continue;
        }
        if (workHit(hit) || !contentHit(hit) || placed.has(hit.key)) continue;
        const found = remoteRow(hit, input);
        if (found === undefined) continue;
        placed.add(hit.key);
        mentions.push(snippetShown(found).row);
    }
    return { more, mentions };
}

/**
 * Everything the palette is currently offering, as the flat list its highlight
 * addresses and as the sections it draws.
 *
 * An empty query answers with what the reader is likely to open next. Anything
 * typed answers first from what this window holds: its work, the open
 * workspace's files, artifacts, and shared Surfaces, then
 * the window's acts and its settings. Those three are listed by their best
 * answer, so a typed act ("fold sidebar") is not left under work that merely
 * contains one of its words. Work that is over comes after them.
 *
 * Whatever the Happy Agent's search adds comes last, below all of that, in
 * the order it arrives in: what it found by name, then where it found the
 * words inside something. Its answer only ever appends, so no row already on
 * screen moves when it lands and the highlighted row stays the row it was.
 * The one exception is the app's own pages, which it ranks first when their
 * names answer: they are fused into the window's own answer, at its top.
 */
export function commandPaletteResults(input: CommandPaletteInput): CommandPaletteResults {
    const query = input.query.trim().toLowerCase();
    const scope = input.scope ?? "everything";
    if (scope !== "everything") {
        const sections = scopedSections(input, scope);
        return numberedResults(query.length === 0 ? sections : visitTimesShown(sections, input));
    }
    const sections: CommandPaletteSection[] = [];
    if (query.length === 0) {
        for (const section of commandPaletteSuggestionSections(input))
            if (section.rows.length > 0) sections.push(section);
    } else {
        const offers = workOffers(input);
        const local = pagesFused(input, localFound(input, offers));
        const workRank = (offer: WorkOffer) => rowRank(query, offer.row.title, ...offer.keywords);
        const offered: readonly {
            readonly id: CommandPaletteSectionId;
            readonly label: string;
            readonly rows: readonly CommandPaletteRow[];
            readonly best: number;
        }[] = [
            { id: "results" as const, label: t().app.palette.results, rows: local },
            {
                id: "actions" as const,
                label: t().app.palette.actions,
                rows: rankedOf(
                    actionOffers(input, updateRow(input)).flatMap((offer) => {
                        const rank = rowRank(
                            query,
                            offer.row.title,
                            offer.row.meta,
                            offer.keywords,
                        );
                        return rank === undefined ? [] : [{ rank, updatedAt: 0, row: offer.row }];
                    }),
                    SECTION_LIMIT,
                ),
            },
            {
                id: "settings" as const,
                label: t().common.word.settings,
                rows: rankedOf(settingsSectionRows(input), SECTION_LIMIT),
            },
        ].map((section) => ({
            id: section.id,
            label: section.label,
            rows: section.rows.map((entry) => entry.row),
            best: Math.min(...section.rows.map((entry) => entry.rank)),
        }));
        for (const section of offered
            .filter((candidate) => candidate.rows.length > 0)
            .sort((left, right) => left.best - right.best))
            sections.push({ id: section.id, label: section.label, rows: section.rows });
        // Work that is over answers after every live answer, however well
        // its title matches.
        const archived = workRanked(
            offers.filter((offer) => offer.tier === 2),
            input,
            workRank,
            SECTION_LIMIT,
        );
        if (archived.length > 0)
            sections.push({
                id: "archived",
                label: t().app.palette.archived,
                rows: archived.map((entry) => entry.row),
            });
        const shown = new Set(
            [...local, ...archived].flatMap((entry) =>
                entry.key === undefined ? [] : [entry.key],
            ),
        );
        const remote = remoteSections(input, offers, shown);
        if (remote.more.length > 0)
            sections.push({ id: "more", label: t().app.palette.moreResults, rows: remote.more });
        if (remote.mentions.length > 0)
            sections.push({
                id: "mentions",
                label: t().app.palette.mentions,
                rows: remote.mentions,
            });
    }
    return numberedResults(query.length === 0 ? sections : visitTimesShown(sections, input));
}

/** How many rows a narrowed scope lists, before what the Happy Agent adds. */
const SCOPE_LIMIT = 50;

/** The words a scope is called by, on its tab and over its rows. */
export function commandPaletteScopeLabel(scope: CommandPaletteScope): string {
    const words = t().app.palette;
    switch (scope) {
        case "everything":
            return words.scopeEverything;
        case "channels":
            return words.scopeChannels;
        case "people":
            return words.scopePeople;
        case "agents":
            return words.scopeAgents;
        case "artifacts":
            return words.scopeArtifacts;
    }
}

/** The narrowed scope a row belongs to, by what it opens; undefined for one only everything shows. */
function rowScope(row: CommandPaletteRow): CommandPaletteScope | undefined {
    if (row.kind !== "command") return undefined;
    switch (row.command.kind) {
        case "messagingChannelOpen":
            return "channels";
        case "userProfileOpen":
            return "people";
        // Only a conversation is opened by its link, so one is an agent too.
        case "chatOpen":
        case "hiddenBotOpen":
        case "botOpen":
        case "automatonOpen":
        case "happyLinkOpen":
            return "agents";
        case "artifactOpen":
            return "artifacts";
        default:
            return undefined;
    }
}

/** The narrowed scope a Happy Agent hit belongs to; undefined for one only everything shows. */
function hitScope(hit: HappyAgentSearchHit): CommandPaletteScope | undefined {
    switch (hit.type) {
        case "channel":
        case "channel_message":
            return "channels";
        case "user":
            return "people";
        case "agent":
        case "message":
        case "task":
        case "bot":
        case "automaton":
            return "agents";
        case "artifact":
        case "document":
        case "todo":
        case "calendar_event":
            return "artifacts";
        default:
            return undefined;
    }
}

/**
 * The people this window knows, from the team its messaging reads, for the
 * People scope. A person opens their profile, which only Happy Cloud has.
 */
function peopleRows(input: CommandPaletteInput): Ranked[] {
    const messaging = input.messaging;
    if (!input.happyCloud || messaging?.status !== "ready") return [];
    const query = input.query.trim().toLowerCase();
    const rows: Ranked[] = [];
    for (const person of messaging.people.values()) {
        const rank = rowRank(query, person.name);
        if (rank === undefined) continue;
        const key = `user:${person.id}`;
        rows.push({
            rank,
            key,
            updatedAt: 0,
            row: {
                kind: "command",
                id: key,
                title: person.name,
                meta: t().app.palette.person,
                glyph: {
                    kind: "avatar",
                    initials: initialsOf(person.name),
                    ...(person.imageUrl
                        ? { imageUrl: person.imageUrl }
                        : { placeholderSeed: person.id }),
                },
                command: {
                    kind: "userProfileOpen",
                    happyAgentId: input.happyAgentId,
                    userId: person.id,
                },
            },
        });
    }
    return rows;
}

/**
 * What one narrowed scope finds, in one list under its own name: everything
 * of that kind this window holds, best match first, then what is over, then
 * whatever the Happy Agent adds. An empty query matches all of it, so a scope
 * opened before typing lists what it holds, most recently visited first.
 */
function scopedSections(
    input: CommandPaletteInput,
    scope: Exclude<CommandPaletteScope, "everything">,
): CommandPaletteSection[] {
    const query = input.query.trim().toLowerCase();
    const offers = workOffers(input);
    const workRank = (offer: WorkOffer) => rowRank(query, offer.row.title, ...offer.keywords);
    const inScope = (entry: Ranked) => rowScope(entry.row) === scope;
    const found = [
        ...workRanked(
            offers.filter((offer) => offer.tier < 2),
            input,
            workRank,
            Infinity,
        ),
        ...artifactRows(input),
        ...automatonAndSpaceRows(input),
        ...messagingRows(input),
        ...peopleRows(input),
    ]
        .filter(inScope)
        .sort(
            (left, right) =>
                left.rank - right.rank ||
                (left.tier ?? 0) - (right.tier ?? 0) ||
                (left.visit ?? Infinity) - (right.visit ?? Infinity) ||
                right.updatedAt - left.updatedAt,
        )
        .slice(0, SCOPE_LIMIT);
    const archived = workRanked(
        offers.filter((offer) => offer.tier === 2),
        input,
        workRank,
        SCOPE_LIMIT,
    ).filter(inScope);
    const sections: CommandPaletteSection[] = [];
    if (found.length > 0)
        sections.push({
            id: "results",
            label: commandPaletteScopeLabel(scope),
            rows: found.map((entry) => entry.row),
        });
    if (query.length > 0 && archived.length > 0)
        sections.push({
            id: "archived",
            label: t().app.palette.archived,
            rows: archived.map((entry) => entry.row),
        });
    if (query.length === 0) return sections;
    const shown = new Set(
        [...found, ...archived].flatMap((entry) => (entry.key === undefined ? [] : [entry.key])),
    );
    const remote = remoteSections(
        {
            ...input,
            ...(input.remote
                ? { remote: input.remote.filter((hit) => hitScope(hit) === scope) }
                : {}),
        },
        offers,
        shown,
        SCOPE_LIMIT,
    );
    const more = remote.more.filter((row) => rowScope(row) === scope);
    const mentions = remote.mentions.filter((row) => rowScope(row) === scope);
    if (more.length > 0)
        sections.push({ id: "more", label: t().app.palette.moreResults, rows: more });
    if (mentions.length > 0)
        sections.push({ id: "mentions", label: t().app.palette.mentions, rows: mentions });
    return sections;
}

/**
 * A typed answer wears the same visit times as the empty palette's Recent, so
 * a row reads the same wherever it is found. Only the order differs: a typed
 * answer is ranked by how well it matches, not by when it was visited.
 */
function visitTimesShown(
    sections: readonly CommandPaletteSection[],
    context: CommandPaletteContext,
): CommandPaletteSection[] {
    const visitedAt = new Map<string, number>();
    const bySession = new Map<string, string>();
    for (const offer of workOffers(context))
        for (const session of offer.sessions)
            if (!bySession.has(session)) bySession.set(session, offer.row.id);
    for (const visit of context.visits) {
        if (visit.visitedAt === undefined) continue;
        const id =
            visit.type === "session"
                ? bySession.get(visit.sessionId)
                : visit.type === "artifact"
                  ? `artifact:${visit.artifactId}`
                  : undefined;
        if (id !== undefined && !visitedAt.has(id)) visitedAt.set(id, visit.visitedAt);
    }
    if (visitedAt.size === 0) return [...sections];
    return sections.map((section) => ({
        ...section,
        rows: section.rows.map((row) => {
            if (row.kind !== "command") return row;
            const at = visitedAt.get(row.id);
            return at === undefined ? row : { ...row, visitedAt: at };
        }),
    }));
}

/** The sections whose rows go somewhere, and so are numbered for ⌘1…⌘9. */
const NUMBERED_SECTIONS: ReadonlySet<CommandPaletteSectionId> = new Set([
    "recent",
    "results",
    "archived",
    "more",
    "mentions",
]);

const NUMBER_SHORTCUTS = Array.from({ length: 9 }, (_, index) =>
    commandShortcut(String(index + 1)),
);

/**
 * The flat result list, with the first nine rows that open something wearing
 * the ⌘-number that opens them, counted down the list as the reader sees it.
 */
function numberedResults(sections: readonly CommandPaletteSection[]): CommandPaletteResults {
    const numbered: number[] = [];
    let index = 0;
    const shown = sections.map((section) => ({
        ...section,
        rows: section.rows.map((row) => {
            const flat = index++;
            if (
                row.kind !== "command" ||
                !NUMBERED_SECTIONS.has(section.id) ||
                numbered.length === NUMBER_SHORTCUTS.length
            )
                return row;
            const shortcut = NUMBER_SHORTCUTS[numbered.length]!;
            numbered.push(flat);
            return { ...row, shortcut };
        }),
    }));
    return {
        sections: shown,
        rows: shown.flatMap((section) => section.rows),
        numbered,
    };
}

/**
 * Where the highlight lands after an arrow key. It wraps, because a list this
 * short is a ring: pressing Down at the bottom is a reader asking for the top.
 */
export function commandPaletteIndexMove(
    current: number,
    direction: 1 | -1,
    length: number,
): number {
    if (length === 0) return 0;
    const clamped = Math.min(Math.max(current, 0), length - 1);
    return (clamped + direction + length) % length;
}

/** What names each row, in the flat order; one thing can be offered in two sections. */
export function commandPaletteRowKeys(results: CommandPaletteResults): readonly string[] {
    return results.sections.flatMap((section) =>
        section.rows.map((row) => `${section.id}/${row.id}`),
    );
}

/** A row the highlight was on, and the place it had. */
export interface CommandPaletteHighlight {
    readonly key: string;
    readonly index: number;
}

/**
 * Where the highlighted row stands now. One that left the list gives its place
 * to the row there; with nothing highlighted yet it is the top one.
 */
export function commandPaletteHighlightIndex(
    keys: readonly string[],
    highlight: CommandPaletteHighlight | undefined,
): number {
    if (highlight === undefined) return 0;
    const index = keys.indexOf(highlight.key);
    return index >= 0 ? index : Math.max(0, Math.min(highlight.index, keys.length - 1));
}

/**
 * The row a highlight names. The index is clamped rather than trusted, because
 * the list narrows under it as the query is typed.
 */
export function commandPaletteRowAt(
    results: CommandPaletteResults,
    index: number,
): CommandPaletteRow | undefined {
    if (results.rows.length === 0) return undefined;
    return results.rows[Math.min(Math.max(index, 0), results.rows.length - 1)];
}
