import { stringCompare } from "./orderKeyDecimal.js";

/**
 * Whether `candidate` is a later version than `current`. Resource versions are
 * UUIDv7s, minted at the moment the resource changed, so their plain string
 * order is their order in time.
 */
export function happyAgentVersionNewer(candidate: string, current: string): boolean {
    return stringCompare(candidate, current) > 0;
}
