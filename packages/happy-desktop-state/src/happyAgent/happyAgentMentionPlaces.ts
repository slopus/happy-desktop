import { t } from "happy-desktop-i18n";
import { escapeMarkdownText, formatHappyMarkdownLink } from "happy-desktop-client";
import type { HappyAgentArtifact } from "../artifacts/artifactTypes.js";
import type { HappyAgentAutomaton } from "../automata/automatonTypes.js";
import { happyAgentSpaceIdValid } from "../spaces/spaceLink.js";
import type { HappyAgentSpace } from "../spaces/spaceRead.js";
import type { HappyAgentTeammate } from "../happyAgentConnection/types.js";
import type { HappyMessagingChannel } from "../messaging/messagingTypes.js";
import type { HappyMessagingSnapshot } from "../messaging/messagingStore.js";
import type { ComposerMention } from "../modules/composer/composerState.js";
import type { HappyAgentSurfaceCatalogSnapshot } from "../surfaces/surfaceCatalogStore.js";
import { happyAgentSurfaceShown } from "../surfaces/surfaceTypes.js";
import {
    happyAgentComputeOsName,
    type HappyAgentComputeMachine,
} from "./happyAgentComputeStore.js";
import { happyAgentTeamProjectIs } from "../teamProjects/teamProject.js";
import { happyAgentEntityTile } from "./happyAgentEntityIcon.js";
import type { HappyAgentRepository } from "./happyAgentRepositoriesStore.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type { HappyAgentSessionId } from "./happyAgentTypes.js";

/**
 * The one label a link to a Happy Cloud project is ever written with. Never its
 * name, which a reader without access must not learn: whoever may read the
 * project is shown what it is called now.
 */
export const HAPPY_AGENT_TEAM_PROJECT_LABEL = "Project";

/** How many of each group one `@` token offers at most. */
const MENTION_PLACES_LIMIT = 5;

/**
 * Everything an `@` token can name beyond the files of a workspace, as the
 * client holds it: what `HappyAgentMentionSources.get` reads.
 */
export interface HappyAgentMentionLists {
    /** The other people on the team, held by the connection from its bootstrap. */
    readonly teammates: readonly HappyAgentTeammate[];
    readonly list: HappyAgentSessionListSnapshot;
    readonly automata: readonly HappyAgentAutomaton[];
    /** The whole artifact catalog as read so far, newest first. */
    readonly artifacts: readonly HappyAgentArtifact[];
    readonly spaces: readonly HappyAgentSpace[];
    readonly catalog: HappyAgentSurfaceCatalogSnapshot | undefined;
    /** The computers a Happy Cloud server lists for the reader; empty anywhere else. */
    readonly computers: readonly HappyAgentComputeMachine[];
    /** The repositories a Happy Cloud server lists for the reader; empty where `computers` is. */
    readonly repositories: readonly HappyAgentRepository[];
}

/**
 * The lists every `@` picker reads, wherever it is: a chat with an agent or
 * a channel among people. `hold` keeps the ones only read while something
 * shows them (the artifact catalog, the Spaces, the computers and the
 * repositories) read and followed while a token is open, and tells the listener each time any list changed.
 */
export interface HappyAgentMentionSources {
    get(): HappyAgentMentionLists;
    hold(listener: () => void): () => void;
}

/**
 * What an `@` token names before the files it does, in one order wherever it
 * is typed: people, those already in this chat first, then tasks, bots,
 * automata, the reader's project chats, Happy Cloud projects, artifacts, Spaces, Surfaces, computers,
 * and repositories, at most five of each, whose name holds the typed text. Each is written as the
 * link that names it, labelled with its name so the words read on any surface
 * that cannot look it up; a Happy Cloud project's says only that it is one. The chat the draft is written in is not offered to
 * itself; a draft that starts a chat has none.
 */
export function happyAgentMentionPlaces(input: {
    readonly query: string;
    readonly lists: HappyAgentMentionLists;
    readonly conversationId?: HappyAgentSessionId;
    /** The people already in this chat: its owner and whoever has written in it, or its members. */
    readonly present?: ReadonlySet<string>;
}): readonly ComposerMention[] {
    const { lists } = input;
    const needle = input.query.trim().toLowerCase();
    const matches = (name: string) => name.toLowerCase().includes(needle);
    const present = input.present ?? new Set<string>();
    const people: ComposerMention[] = lists.teammates
        .filter((teammate) => matches(teammate.name))
        // Stable, so each group keeps the team's name order.
        .sort((a, b) => Number(present.has(b.id)) - Number(present.has(a.id)))
        .slice(0, MENTION_PLACES_LIMIT)
        .map((teammate) => ({
            id: `user:${teammate.id}`,
            label: teammate.name,
            ...(teammate.role === undefined ? {} : { detail: teammate.role }),
            subject: {
                kind: "person",
                userId: teammate.id,
                ...(teammate.imageUrl === undefined ? {} : { imageUrl: teammate.imageUrl }),
            },
            insertion: formatHappyMarkdownLink(
                { type: "reference", reference: { kind: "user", id: teammate.id } },
                teammate.name,
            ),
        }));
    /** One group: the first matches, each once. */
    const group = <T>(
        entries: readonly T[],
        name: (entry: T) => string,
        mention: (entry: T, label: string) => ComposerMention | undefined,
    ): ComposerMention[] => {
        const found: ComposerMention[] = [];
        const seen = new Set<string>();
        for (const entry of entries) {
            if (found.length >= MENTION_PLACES_LIMIT) break;
            const label = name(entry).trim();
            if (label === "" || !matches(label)) continue;
            const made = mention(entry, label);
            if (made === undefined || seen.has(made.id)) continue;
            seen.add(made.id);
            found.push(made);
        }
        return found;
    };
    const chat = (
        agentId: string,
        label: string,
        owner: "bot" | "task" | "conversation",
        detail?: string,
    ): ComposerMention | undefined =>
        agentId === input.conversationId
            ? undefined
            : {
                  id: `agent:${agentId}`,
                  label,
                  ...(detail === undefined ? {} : { detail }),
                  subject: { kind: "agent", owner },
                  insertion: formatHappyMarkdownLink(
                      { type: "reference", reference: { kind: "agent", id: agentId } },
                      label,
                  ),
              };
    // A project is a task of its own kind, offered apart from the others.
    const tasks = group(
        lists.list.tasks.filter((task) => !happyAgentTeamProjectIs(task)),
        (task) => task.name,
        (task, label) => chat(task.conversation.id, label, "task"),
    );
    const bots = group(
        lists.list.bots,
        (bot) => bot.name,
        (bot, label) => chat(bot.conversation.id, label, "bot"),
    );
    const automata = group(
        lists.automata,
        (automaton) => automaton.name,
        (automaton, label) => chat(automaton.agentId, label, "bot"),
    );
    const projectChats: { readonly id: string; readonly title: string; readonly place: string }[] =
        [];
    if (lists.list.projects.type === "ready")
        for (const project of lists.list.projects.value) {
            for (const conversation of project.conversations)
                projectChats.push({ ...conversation, place: project.name });
            for (const worktree of project.worktrees)
                for (const conversation of worktree.conversations)
                    projectChats.push({ ...conversation, place: worktree.name });
        }
    const chats = group(
        projectChats,
        (conversation) => conversation.title,
        (conversation, label) => chat(conversation.id, label, "conversation", conversation.place),
    );
    const teamProjects = group(
        // Every one the reader may read, those in their own list first.
        [...lists.list.tasks, ...lists.list.taskDirectory].filter(happyAgentTeamProjectIs),
        (task) => task.name,
        (task, label) => ({
            id: `project:${task.id}`,
            label,
            subject: {
                kind: "project",
                ...(task.avatar
                    ? {
                          imageUrl: task.avatar.url,
                          ...(task.avatar.icon
                              ? { imageTile: happyAgentEntityTile(task.avatar.icon) }
                              : {}),
                      }
                    : {}),
            },
            insertion: formatHappyMarkdownLink(
                { type: "reference", reference: { kind: "agent", id: task.conversation.id } },
                HAPPY_AGENT_TEAM_PROJECT_LABEL,
            ),
        }),
    );
    const artifacts = group(
        lists.artifacts.filter((artifact) => artifact.status === "active"),
        (artifact) => artifact.title,
        (artifact, label) => ({
            id: `artifact:${artifact.id}`,
            label,
            subject: { kind: "artifact", type: artifact.type },
            insertion: formatHappyMarkdownLink(
                { type: "reference", reference: { kind: "artifact", id: artifact.id } },
                label,
            ),
        }),
    );
    const spaces = group(
        lists.spaces,
        (space) => space.title,
        (space, label) =>
            happyAgentSpaceIdValid(space.id)
                ? {
                      id: `space:${space.id}`,
                      label,
                      subject: { kind: "space" },
                      // Spaces have a link grammar of their own; see `happyAgentSpaceLinkParse`.
                      insertion: `[${escapeMarkdownText(label)}](happy://spaces/${space.id})`,
                  }
                : undefined,
    );
    // A catalog of vaults alone is a Happy Cloud server's, which has no Surfaces.
    const vaults = lists.catalog?.vaultsOnly === true ? lists.catalog.vaultLinkHost : undefined;
    const surfaces = group(
        // An artifact, bot, or task kept among the Surfaces is mentioned as
        // itself, not as the Surface pointing at it.
        (lists.catalog?.joined ?? []).filter(
            (surface) => surface.target === undefined && happyAgentSurfaceShown(surface.type),
        ),
        (surface) => surface.name,
        (surface, label) => ({
            id: `${vaults === undefined ? "surface" : "vault"}:${surface.id}`,
            label,
            subject:
                vaults === undefined ? { kind: "surface", type: surface.type } : { kind: "vault" },
            insertion: formatHappyMarkdownLink(
                {
                    type: "reference",
                    reference: { kind: vaults === "vaults" ? "vault" : "surface", id: surface.id },
                },
                label,
            ),
        }),
    );
    const computers = group(
        lists.computers,
        (computer) => computer.name,
        (computer, label) => ({
            id: `computer:${computer.id}`,
            label,
            detail: [
                happyAgentComputeOsName(computer.os),
                t().settingsAccess.compute.status({ status: computer.status }),
            ]
                .filter(Boolean)
                .join(" · "),
            subject: { kind: "computer" },
            insertion: formatHappyMarkdownLink(
                { type: "reference", reference: { kind: "computer", id: computer.id } },
                label,
            ),
        }),
    );
    const repositories = group(
        lists.repositories,
        (repository) => repository.name,
        (repository, label) => {
            const location = [repository.host, repository.path].filter(Boolean).join("/");
            return {
                id: `repository:${repository.id}`,
                label,
                ...(location === "" ? {} : { detail: location }),
                subject: { kind: "repository" },
                insertion: formatHappyMarkdownLink(
                    { type: "reference", reference: { kind: "repository", id: repository.id } },
                    label,
                ),
            };
        },
    );
    return [
        ...people,
        ...tasks,
        ...bots,
        ...automata,
        ...chats,
        ...teamProjects,
        ...artifacts,
        ...spaces,
        ...surfaces,
        ...computers,
        ...repositories,
    ];
}

/**
 * The channels a `#` token names: every one the reader can open whose name
 * holds the text after `#`, the reader's own first, then the server's other
 * public channels (`channelsPublic`, which the owner asks to be read when a
 * `#` opens). A direct message or an archived channel is never one. Each is
 * written as its `happy://channels/<id>` link, labelled with its name.
 */
export function happyAgentChannelMentionPlaces(input: {
    readonly query: string;
    readonly messaging: HappyMessagingSnapshot | undefined;
}): readonly ComposerMention[] {
    const messaging = input.messaging;
    if (messaging === undefined) return [];
    const needle = input.query.trim().toLowerCase();
    const browsed = messaging.channelsPublic ?? [];
    const seen = new Set<string>();
    const places: ComposerMention[] = [];
    const channelAdd = (channel: HappyMessagingChannel): void => {
        if (places.length >= MENTION_PLACES_LIMIT) return;
        const name = channel.name;
        if (channel.kind !== "channel" || name === null || channel.archivedAt !== null) return;
        if (seen.has(channel.id)) return;
        if (!name.toLowerCase().includes(needle)) return;
        seen.add(channel.id);
        places.push({
            id: `channel:${channel.id}`,
            label: name,
            ...(channel.topic === "" ? {} : { detail: channel.topic }),
            subject: { kind: "channel" },
            insertion: formatHappyMarkdownLink(
                { type: "reference", reference: { kind: "channel", id: channel.id } },
                name,
            ),
        });
    };
    for (const joined of messaging.channels) channelAdd(joined.channel);
    for (const joined of messaging.hidden) channelAdd(joined.channel);
    for (const channel of browsed) channelAdd(channel);
    return places;
}
