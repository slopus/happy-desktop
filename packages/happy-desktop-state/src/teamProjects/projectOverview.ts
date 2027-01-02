import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { happyAgentArtifactTypeProject } from "../artifacts/artifactProject.js";
import type { HappyAgentArtifactType } from "../artifacts/artifactTypes.js";
import {
    happyAgentEntityAvatarProject,
    happyAgentEntityTile,
} from "../happyAgent/happyAgentEntityIcon.js";
import type { HappyAgentEntityTile } from "../happyAgent/happyAgentTypes.js";

/*
 * The Overview of a project (happy-cluster's `docs/project-overview.md`): the
 * text its coordinator wrote and the apps pinned below it, each as this reader
 * may see it. One they may not open arrives without a name.
 */

const sizeSchema = Type.Union([Type.Literal("small"), Type.Literal("wide"), Type.Literal("large")]);
const overviewSchema = Type.Object({
    text: Type.String(),
    updatedAt: Type.Number(),
    cards: Type.Array(Type.Unknown()),
});
const answerSchema = Type.Object({ overview: Type.Union([overviewSchema, Type.Null()]) });
const hiddenSchema = Type.Object({
    id: Type.String(),
    size: sizeSchema,
    state: Type.Union([Type.Literal("no_access"), Type.Literal("deleted")]),
});
const shownSchema = Type.Object({
    id: Type.String(),
    size: sizeSchema,
    state: Type.Literal("shown"),
    title: Type.String(),
    type: Type.String(),
    summary: Type.Union([Type.String(), Type.Null()]),
    number: Type.Number(),
    face: Type.Union([Type.String(), Type.Null()]),
    cover: Type.Unknown(),
    avatar: Type.Unknown(),
    artifactId: Type.Optional(Type.String()),
    taskArtifactId: Type.Optional(Type.String()),
    taskId: Type.Optional(Type.String()),
    spaceId: Type.Optional(Type.String()),
});
const coverSchema = Type.Object({ path: Type.String({ minLength: 1 }) });

export type HappyAgentProjectOverviewAppSize = Static<typeof sizeSchema>;

/** What a card pins: an artifact of the catalog, the artifact a task is, by its agent, or a Space. */
export type HappyAgentProjectOverviewApp = Readonly<{
    kind: "artifact" | "task" | "space";
    id: string;
}>;

/** What names an app's tab in the strip; no agent's ID has a space. */
export const projectOverviewAppTabId = (app: HappyAgentProjectOverviewApp): string =>
    `${app.kind} ${app.id}`;

export type HappyAgentProjectOverviewIcon = {
    readonly url?: string;
    readonly tile?: HappyAgentEntityTile;
};

/** One card as its reader is shown it. */
export type HappyAgentProjectOverviewAppCard = {
    readonly id: string;
    readonly size: HappyAgentProjectOverviewAppSize;
} & (
    | { readonly state: "no_access" | "deleted" }
    | {
          readonly state: "shown";
          readonly app: HappyAgentProjectOverviewApp;
          /** The version the card shows, which is its latest. */
          readonly number: number;
          readonly title: string;
          readonly type: HappyAgentArtifactType | "space";
          readonly summary?: string;
          readonly icon?: HappyAgentProjectOverviewIcon;
          readonly cover?: { readonly url: string };
          /** It draws its card itself, with the page `HappyAgentProjectOverviewStore.face` gives. */
          readonly live: boolean;
      }
);

export interface HappyAgentProjectOverview {
    /** Markdown. */
    readonly text: string;
    readonly cards: readonly HappyAgentProjectOverviewAppCard[];
}

/** The app's own routes, under the server's address. */
export function projectOverviewAppPath(app: HappyAgentProjectOverviewApp): string {
    const of = { artifact: "artifacts", task: "task-artifacts", space: "spaces" }[app.kind];
    return `v0/${of}/${encodeURIComponent(app.id)}`;
}

/** One file of a version of the app, under its routes. */
export function projectOverviewAppFile(
    app: HappyAgentProjectOverviewApp,
    number: number,
    path: string,
): string {
    const file = path.split("/").map(encodeURIComponent).join("/");
    return `${projectOverviewAppPath(app)}/versions/${String(number)}/files/${file}`;
}

/** A card, or nothing for one of a kind this app does not know. */
function cardRead(endpoint: string, value: unknown): HappyAgentProjectOverviewAppCard | undefined {
    if (Value.Check(hiddenSchema, value))
        return { id: value.id, size: value.size, state: value.state };
    if (!Value.Check(shownSchema, value)) return undefined;
    const app: HappyAgentProjectOverviewApp | undefined =
        value.artifactId !== undefined
            ? { kind: "artifact", id: value.artifactId }
            : value.taskArtifactId !== undefined
              ? { kind: "task", id: value.taskArtifactId }
              : value.spaceId !== undefined
                ? { kind: "space", id: value.spaceId }
                : undefined;
    if (app === undefined) return undefined;
    const picture =
        app.kind === "artifact"
            ? `${projectOverviewAppPath(app)}/image`
            : app.kind === "space"
              ? `${projectOverviewAppPath(app)}/avatar`
              : // What a task is wears the task's own picture.
                `v0/tasks/${encodeURIComponent(value.taskId ?? "")}/avatar`;
    const avatar = happyAgentEntityAvatarProject(endpoint, `/${picture}`, value.avatar);
    const icon = avatar?.icon;
    const tile = happyAgentEntityTile(icon);
    return {
        id: value.id,
        size: value.size,
        state: "shown",
        app,
        number: value.number,
        title: value.title,
        type: app.kind === "space" ? "space" : happyAgentArtifactTypeProject(value.type),
        ...(value.summary ? { summary: value.summary } : {}),
        ...(avatar === null
            ? {}
            : {
                  icon: {
                      // An emoji is a character, and has no picture to load.
                      ...(icon?.kind === "emoji" ? {} : { url: avatar.url }),
                      ...(tile === undefined ? {} : { tile }),
                  },
              }),
        ...(Value.Check(coverSchema, value.cover)
            ? {
                  cover: {
                      url: `${endpoint.replace(/\/$/u, "")}/${projectOverviewAppFile(app, value.number, value.cover.path)}`,
                  },
              }
            : {}),
        live: value.face === "page",
    };
}

/** What an Overview route answered: null for a project without one. */
export function projectOverviewRead(
    endpoint: string,
    answer: unknown,
): HappyAgentProjectOverview | null {
    if (!Value.Check(answerSchema, answer))
        throw new Error("The server did not say the project's overview.");
    const { overview } = answer;
    return overview === null
        ? null
        : {
              text: overview.text,
              cards: overview.cards.flatMap((card) => cardRead(endpoint, card) ?? []),
          };
}

/** `cards` with one put after another, or first; as they are where either is gone. */
export function projectOverviewCardPlace(
    cards: readonly HappyAgentProjectOverviewAppCard[],
    cardId: string,
    afterId: string | null,
): readonly HappyAgentProjectOverviewAppCard[] {
    const moved = cards.find((card) => card.id === cardId);
    const rest = cards.filter((card) => card.id !== cardId);
    const index = afterId === null ? 0 : rest.findIndex((card) => card.id === afterId) + 1;
    return moved === undefined || (afterId !== null && index === 0)
        ? cards
        : [...rest.slice(0, index), moved, ...rest.slice(index)];
}
