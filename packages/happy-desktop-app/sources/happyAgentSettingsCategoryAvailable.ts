/**
 * Machine-local settings have no Cloud counterpart, including direct links.
 * Experimental stays: its switches are the app's own, whichever host is open.
 */
export function happyAgentSettingsCategoryAvailable(section: string, happyCloud: boolean): boolean {
    if (!happyCloud) return true;
    return !["debug", "file-tiers", "instructions", "mobile-access", "voice"].includes(section);
}
