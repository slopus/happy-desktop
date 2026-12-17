/** The counters a row has shown, independent of which one currently calls for attention. */
interface Counts {
    readonly unread: number;
    readonly mentions: number;
    readonly lastSeq: number;
}

export interface SidebarNewMessages {
    readonly scope: string;
    readonly cap: number;
    readonly rows: ReadonlyMap<string, Counts & { readonly counter: "unread" | "mentions" | null }>;
}

/** Seeing a row acknowledges its current counts for this sidebar only. It never reads the chat. */
export function sidebarNewMessages() {
    const scopes = new Map<string, Map<string, Counts>>();
    let seen = new Map<string, Counts>();
    let messages: SidebarNewMessages | undefined;
    return {
        update(next: SidebarNewMessages | undefined) {
            if (messages === next) return false;
            messages = next;
            if (next) {
                seen = scopes.get(next.scope) ?? new Map<string, Counts>();
                scopes.set(next.scope, seen);
                // If some messages were read elsewhere, a later increase from the
                // lower count should signal again, even before the next scroll.
                for (const [id, prior] of seen) {
                    const row = next.rows.get(id);
                    if (!row) seen.delete(id);
                    else if (row.unread < prior.unread || row.mentions < prior.mentions)
                        seen.set(id, {
                            unread: Math.min(prior.unread, row.unread),
                            mentions: Math.min(prior.mentions, row.mentions),
                            lastSeq: prior.lastSeq,
                        });
                }
            }
            return true;
        },
        /** Called in display order by the sidebar's existing row visibility pass. */
        unseenAbove(id: string, above: boolean): boolean {
            if (!messages) return false;
            const row = messages.rows.get(id);
            if (!row) return false;
            if (!above) {
                seen.set(id, row);
                return false;
            }
            const { counter } = row;
            if (!counter || !row[counter]) return false;
            const prior = seen.get(id);
            return (
                !prior ||
                row[counter] > prior[counter] ||
                (row[counter] >= messages.cap && row.lastSeq > prior.lastSeq)
            );
        },
    };
}
