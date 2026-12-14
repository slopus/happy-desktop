/**
 * Machine-local settings have no Cloud counterpart. Mobile access does: there
 * it signs a phone in to the server instead of pairing one with this computer.
 */
export function happyAgentSettingsCategoryAvailable(section: string, happyCloud: boolean): boolean {
    if (!happyCloud) return true;
    return !["experimental", "debug", "file-tiers", "instructions", "voice"].includes(section);
}
