import type {
    HappyAgentScrollMemoryDocument,
    HappyAgentScrollMemoryPersistence,
} from "happy-desktop-state";
import { desktopSettledStorageCreate, type DesktopSettledStorage } from "./desktopSettledStorage";

const SCROLL_MEMORY_PREFIX = "happy.happy-agent.scroll-memory.v1:";

/** Where one Happy Agent's reading places are kept. */
export function desktopScrollMemoryKey(happyAgentId: string): string {
    return `${SCROLL_MEMORY_PREFIX}${happyAgentId}`;
}

/** As many places as one window keeps; the least recently left go first. */
const CONVERSATION_MAX = 200;

/** Only the conversations this window scrolled since replace what storage holds. */
function scrollMemoryMerge(
    held: HappyAgentScrollMemoryDocument | undefined,
    previous: HappyAgentScrollMemoryDocument | undefined,
    next: HappyAgentScrollMemoryDocument,
): HappyAgentScrollMemoryDocument {
    const placesOf = (document: HappyAgentScrollMemoryDocument | undefined) =>
        new Map((document?.conversations ?? []).map((entry) => [entry.conversationId, entry]));
    const places = placesOf(held);
    const before = placesOf(previous);
    const after = placesOf(next);
    for (const id of before.keys()) if (!after.has(id)) places.delete(id);
    for (const [id, entry] of after)
        if (JSON.stringify(before.get(id)) !== JSON.stringify(entry)) {
            places.delete(id);
            places.set(id, entry);
        }
    return { conversations: [...places.values()].slice(-CONVERSATION_MAX) };
}

/**
 * Where this window remembers the place the reader left each conversation of
 * one Happy Agent, so a restart reopens a conversation read part way up where
 * it was rather than at its newest message.
 *
 * Scrolling reports a new place every frame, so it is written at most once
 * every 250 ms while scrolling, and right away when the window is hidden. One
 * instance per Happy Agent, for the same reason the view preferences are
 * shared: a second one would race the first's writes.
 */
const shared = new Map<string, DesktopSettledStorage<HappyAgentScrollMemoryDocument>>();
export function desktopScrollMemoryPersistence(
    happyAgentId: string,
): HappyAgentScrollMemoryPersistence {
    let persistence = shared.get(happyAgentId);
    if (!persistence) {
        persistence = desktopSettledStorageCreate<HappyAgentScrollMemoryDocument>(
            desktopScrollMemoryKey(happyAgentId),
            scrollMemoryMerge,
        );
        shared.set(happyAgentId, persistence);
    }
    return persistence;
}

/** Stops writing one Happy Agent's reading places, whose record is being erased. */
export function desktopScrollMemoryForget(happyAgentId: string): void {
    shared.get(happyAgentId)?.forget();
}
