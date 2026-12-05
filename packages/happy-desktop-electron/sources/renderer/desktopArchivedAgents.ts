import type {
    HappyAgentUserSettingsDocument,
    HappyAgentUserSettingsPersistence,
} from "happy-desktop-state";

const ARCHIVED_AGENTS_KEY = "happy.archived-agents.v1";

/**
 * Where this machine keeps its copy of the conversations the person put away
 * from their list. The choices themselves are the person's user settings on
 * each Happy Agent; this record holds the last of them the window knew and the
 * changes not yet sent, so a machine going away and coming back finds every
 * conversation where it was left, plus the device's own choices for a Happy
 * Agent too old to keep them. Every connection's sits in one record, addressed
 * by connection id.
 */
export function desktopArchivedAgentsPersistence(): HappyAgentUserSettingsPersistence {
    return {
        read() {
            try {
                const value = localStorage.getItem(ARCHIVED_AGENTS_KEY);
                return value ? (JSON.parse(value) as HappyAgentUserSettingsDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(ARCHIVED_AGENTS_KEY, JSON.stringify(document));
            } catch {
                // A storage-denied renderer still keeps the choices for as long
                // as the window stays open.
            }
        },
    };
}
