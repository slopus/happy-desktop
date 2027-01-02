import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    APP_API,
    APP_API_SDK,
    appApiCreate,
    widgetPageApiEndpoints,
    type AppApiRequest,
    type AppApiResponse,
} from "../spaces/appApi.js";
import type { UserError } from "../types.js";
import { resourceCreate } from "../widgets/widgetMedia.js";
import type { HappyAgentWidgetPage } from "../widgets/widgetTypes.js";
import {
    projectOverviewAppFile,
    projectOverviewAppPath,
    projectOverviewAppTabId,
    projectOverviewCardPlace,
    projectOverviewRead,
    type HappyAgentProjectOverview,
    type HappyAgentProjectOverviewApp,
    type HappyAgentProjectOverviewAppCard,
    type HappyAgentProjectOverviewAppSize,
    type HappyAgentProjectOverviewIcon,
} from "./projectOverview.js";

/** How often a request is sent before it is given up. */
const ATTEMPTS = 3;
const RESPONSE_MS = 30_000;
/** How long after a read failed it is tried again. */
const RETRY_MS = 5_000;
/** How long one nobody looks at is followed on: the pane's tabs come and go. */
const KEPT_MS = 60_000;
/** The file an app draws its card with. */
const FACE = "card.html";
/** A face has the card's inset, and no edge of its own. */
const FACE_STYLE =
    "<!doctype html><style>:root{--happy-host-page-inset:0px}:where(body){margin:0;overflow:hidden}</style>";
/** Whatever may change what a card shows, or whether its reader may see it. */
const EVENTS = [
    "project.overview.updated",
    "project.updated",
    "artifact.updated",
    "artifact.deleted",
    "taskArtifact.updated",
    "task.updated",
    "spaces.changed",
    "policies.changed",
] as const;

export interface HappyAgentProjectOverviewAppName {
    readonly title: string;
    readonly icon?: HappyAgentProjectOverviewIcon;
}

export interface HappyAgentProjectOverviewSnapshot {
    /** Undefined until it was read once; null where there is none. */
    readonly overview?: HappyAgentProjectOverview | null;
    /**
     * What apps pinned here are called, by `projectOverviewAppTabId`, for the tabs they are opened in.
     * One unpinned since keeps it; one its reader may no longer open does not.
     */
    readonly names: ReadonlyMap<string, HappyAgentProjectOverviewAppName>;
    /** Why the last change made here was not kept. */
    readonly failure?: UserError;
    /** The reader is choosing an app to pin. */
    readonly picking: boolean;
}

/** One project's Overview, kept current while someone looks. */
export interface HappyAgentProjectOverviewStore {
    get(): HappyAgentProjectOverviewSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * The page a card draws itself with, run as the reader, who only reads
     * with it; undefined for a card without one. It stays the same one while
     * its app stays at that version.
     */
    face(cardId: string): HappyAgentWidgetPage | undefined;
    pickerOpen(): void;
    pickerClose(): void;
    /** Pins an app last. It is there once the server has it. */
    cardPin(app: HappyAgentProjectOverviewApp): void;
    cardUnpin(cardId: string): void;
    cardResize(cardId: string, size: HappyAgentProjectOverviewAppSize): void;
    /** Puts a card after another, or first. */
    cardMove(cardId: string, afterId: string | null): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

type Cards = readonly HappyAgentProjectOverviewAppCard[];

/** A change the reader made, shown at once and until the server has answered it. */
interface Change {
    readonly apply: (cards: Cards) => Cards;
    readonly method: "POST" | "PATCH" | "DELETE";
    readonly path: string;
    readonly body: Readonly<Record<string, unknown>>;
}

type Face = HappyAgentWidgetPage & { end(): void };

/** Constructing it opens nothing; it is read and followed while it is subscribed to. */
export function projectOverviewStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly endpoint: string;
    readonly projectId: string;
    readonly response?: AppApiResponse;
}): HappyAgentProjectOverviewStore {
    const { request, sync, endpoint, projectId, response } = deps;
    const state = createStore<HappyAgentProjectOverviewSnapshot>()(() => ({
        picking: false,
        names: new Map(),
    }));
    const path = `v0/projects/${encodeURIComponent(projectId)}/overview`;
    const life = new AbortController();
    /** As the server last said it, before the reader's own unanswered changes. */
    let confirmed: HappyAgentProjectOverview | null | undefined;
    const changes: Change[] = [];
    let sending = false;
    /** Counts what was adopted, so a read that began before a change was answered is dropped. */
    let adopted = 0;
    let stream: AbortController | undefined;
    let reading = false;
    let again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let letGo: ReturnType<typeof setTimeout> | undefined;
    let count = 0;
    /** The pages cards draw themselves with, by their app and its version. */
    const faces = new Map<string, Face>();

    const faceKey = (app: HappyAgentProjectOverviewApp, number: number): string =>
        `${app.kind} ${app.id} ${String(number)}`;
    const namesKeep = (before: Cards, now: Cards): void => {
        if (before === now) return;
        const was = new Map(before.map((card) => [card.id, card]));
        const names = new Map(state.getState().names);
        for (const card of now) {
            const held = was.get(card.id);
            if (card.state === "shown")
                names.set(projectOverviewAppTabId(card.app), {
                    title: card.title,
                    ...(card.icon ? { icon: card.icon } : {}),
                });
            else if (held?.state === "shown") names.delete(projectOverviewAppTabId(held.app));
        }
        state.setState({ names });
    };
    /** Shows what is confirmed under what is still on its way, keeping each card that is as it was. */
    const show = (): void => {
        if (confirmed === undefined) return;
        const before = state.getState().overview;
        if (confirmed === null) {
            if (before !== null) state.setState({ overview: null });
        } else {
            const held = new Map(before?.cards.map((card) => [card.id, card]));
            const next = changes
                .reduce<Cards>((cards, change) => change.apply(cards), confirmed.cards)
                .map((card) => {
                    const same = held.get(card.id);
                    return same !== undefined && JSON.stringify(same) === JSON.stringify(card)
                        ? same
                        : card;
                });
            const cards =
                before?.cards.length === next.length &&
                next.every((card, index) => card === before.cards[index])
                    ? before.cards
                    : next;
            if (cards !== before?.cards || confirmed.text !== before.text)
                state.setState({ overview: { text: confirmed.text, cards } });
        }
        namesKeep(before?.cards ?? [], state.getState().overview?.cards ?? []);
        const shown = new Set(
            state
                .getState()
                .overview?.cards.flatMap((card) =>
                    card.state === "shown" && card.live ? [faceKey(card.app, card.number)] : [],
                ),
        );
        for (const [key, face] of faces) {
            if (shown.has(key)) continue;
            faces.delete(key);
            face.end();
        }
    };
    const adopt = (overview: HappyAgentProjectOverview | null): void => {
        adopted += 1;
        confirmed = overview;
        show();
    };
    const read = async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        clearTimeout(retry);
        reading = true;
        const before = adopted;
        try {
            const overview = projectOverviewRead(
                endpoint,
                await request(
                    "GET",
                    path,
                    undefined,
                    undefined,
                    AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                ),
            );
            if (!signal.aborted && adopted === before) adopt(overview);
        } catch (caught) {
            // A reader who lost the project, or whose server has no overviews, is shown none.
            if (signal.aborted) again ||= stream !== undefined;
            else if (caught instanceof HappyCloudRequestRefusal) adopt(null);
            else retry = setTimeout(() => void read(signal), RETRY_MS);
        } finally {
            reading = false;
        }
        if (again && stream !== undefined) {
            again = false;
            void read(stream.signal);
        }
    };
    /** Whether an event may have changed what is shown here. */
    const concerns = (type: string, payload: unknown): boolean => {
        const of = (payload ?? {}) as Readonly<Record<string, unknown>>;
        const pinned = (kind: HappyAgentProjectOverviewApp["kind"], id: unknown): boolean =>
            confirmed?.cards.some(
                (card) => card.state === "shown" && card.app.kind === kind && card.app.id === id,
            ) === true;
        switch (type) {
            case "project.updated":
            case "project.overview.updated":
                return of.projectId === projectId;
            case "artifact.updated":
            case "artifact.deleted":
                return pinned("artifact", of.artifactId);
            case "taskArtifact.updated":
                return pinned("task", of.taskArtifactId);
            // Who may open a task, and its name and picture, are the task's.
            case "task.updated":
                return (
                    confirmed?.cards.some(
                        (card) =>
                            card.state === "no_access" ||
                            (card.state === "shown" && card.app.kind === "task"),
                    ) === true
                );
            default:
                return (confirmed?.cards.length ?? 0) > 0;
        }
    };
    const follow = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind !== "update") continue;
            const { update } = input;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void read(signal);
                dropped = false;
            } else if (update.kind === "event" && concerns(update.event.type, update.event.payload))
                void read(signal);
        }
    };
    const stop = (): void => {
        stream?.abort();
        stream = undefined;
        clearTimeout(retry);
        again = false;
    };
    /** Sends the changes made here, one after another, each the same request until it is answered. */
    const send = async (): Promise<void> => {
        if (sending) return;
        sending = true;
        for (;;) {
            const change = changes[0];
            if (change === undefined) break;
            const body = { ...change.body, mutationId: deps.idCreate() };
            for (let attempt = 1; ; attempt += 1) {
                try {
                    const overview = projectOverviewRead(
                        endpoint,
                        await request(
                            change.method,
                            change.path,
                            change.method === "DELETE" ? undefined : body,
                            undefined,
                            AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
                        ),
                    );
                    changes.shift();
                    adopt(overview);
                    break;
                } catch (caught) {
                    if (life.signal.aborted) return;
                    if (caught instanceof HappyCloudRequestRefusal || attempt >= ATTEMPTS) {
                        changes.shift();
                        state.setState({ failure: happyAgentUserError(caught) });
                        show();
                        // What was refused was perhaps of a card that is gone.
                        if (stream !== undefined) void read(stream.signal);
                        break;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
                }
            }
        }
        sending = false;
    };
    const change = (made: Change): void => {
        if (life.signal.aborted) return;
        changes.push(made);
        if (state.getState().failure !== undefined) state.setState({ failure: undefined });
        show();
        void send();
    };
    const cardPath = (cardId: string): string => `${path}/cards/${encodeURIComponent(cardId)}`;

    const faceCreate = (
        key: string,
        app: HappyAgentProjectOverviewApp,
        number: number,
        answer: AppApiResponse,
    ): Face => {
        const ended = new AbortController();
        const api = appApiCreate(answer, projectOverviewAppPath(app), widgetPageApiEndpoints);
        /** A page asks for its script and styles once, before it is drawn, and has nothing without them. */
        const sdk = async (input: AppApiRequest): Promise<Response> => {
            for (let attempt = 1; ; attempt += 1) {
                try {
                    const got = await api(input);
                    return new Response(await got.arrayBuffer(), got);
                } catch (caught) {
                    if (input.signal.aborted || attempt >= ATTEMPTS) throw caught;
                    await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
                }
            }
        };
        const resource = resourceCreate<string>({
            keep: 0,
            load: async (signal) => {
                const file = projectOverviewAppFile(app, number, FACE);
                for (let attempt = 1; ; attempt += 1) {
                    try {
                        const got = await answer(file, {
                            signal,
                            redirect: "error",
                            referrerPolicy: "no-referrer",
                        });
                        if (!got.ok) throw new Error(`The card's page answered ${got.status}.`);
                        return `${FACE_STYLE}${await got.text()}`;
                    } catch (caught) {
                        if (signal.aborted || attempt >= ATTEMPTS) throw caught;
                        await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
                    }
                }
            },
        });
        return {
            digest: key,
            ended: ended.signal,
            get: resource.get,
            subscribe: resource.subscribe,
            // Nobody touches a face, so what it would write nobody asked for.
            request: (input) => {
                if (
                    input.method === "GET" &&
                    APP_API_SDK.some((file) => input.path === APP_API + file)
                )
                    return sdk(input);
                return input.method === "GET" || input.path === `${APP_API}debug/log`
                    ? api(input)
                    : Promise.resolve(new Response(null, { status: 403 }));
            },
            end() {
                ended.abort();
                resource.close();
            },
        };
    };

    return {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            clearTimeout(letGo);
            if (++count === 1 && stream === undefined && !life.signal.aborted) {
                stream = new AbortController();
                const { signal } = stream;
                void read(signal);
                void follow(signal).catch(() => undefined);
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) letGo = setTimeout(stop, KEPT_MS);
            };
        },
        face(cardId) {
            const card = state.getState().overview?.cards.find((entry) => entry.id === cardId);
            if (response === undefined || card?.state !== "shown" || !card.live) return undefined;
            const key = faceKey(card.app, card.number);
            let face = faces.get(key);
            if (face === undefined) {
                face = faceCreate(key, card.app, card.number, response);
                faces.set(key, face);
            }
            return face;
        },
        pickerOpen: () => state.setState({ picking: true }),
        pickerClose: () => state.setState({ picking: false }),
        cardPin(app) {
            const name = { artifact: "artifactId", task: "taskArtifactId", space: "spaceId" };
            change({
                apply: (cards) => cards,
                method: "POST",
                path: `${path}/cards`,
                body: { [name[app.kind]]: app.id },
            });
        },
        cardUnpin(cardId) {
            change({
                apply: (cards) => cards.filter((card) => card.id !== cardId),
                method: "DELETE",
                path: cardPath(cardId),
                body: {},
            });
        },
        cardResize(cardId, size) {
            change({
                apply: (cards) =>
                    cards.map((card) =>
                        card.id === cardId && card.size !== size ? { ...card, size } : card,
                    ),
                method: "PATCH",
                path: cardPath(cardId),
                body: { size },
            });
        },
        cardMove(cardId, afterId) {
            change({
                apply: (cards) => projectOverviewCardPlace(cards, cardId, afterId),
                method: "PATCH",
                path: cardPath(cardId),
                body: { after: afterId },
            });
        },
        failureDismiss() {
            if (state.getState().failure !== undefined) state.setState({ failure: undefined });
        },
        [Symbol.dispose]() {
            clearTimeout(letGo);
            life.abort();
            stop();
            for (const face of faces.values()) face.end();
            faces.clear();
        },
    };
}
