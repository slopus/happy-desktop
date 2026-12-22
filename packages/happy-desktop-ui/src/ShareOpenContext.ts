import { createContext } from "react";
import type { HappyAgentShareTarget } from "happy-desktop-state";

/**
 * Opens the window's one Share sheet for something drawn here: an artifact, a
 * file in a vault, a message's attachment. The application supplies it where
 * its server has one; absent, nothing offers Share.
 */
export const ShareOpenContext = createContext<((target: HappyAgentShareTarget) => void) | undefined>(
    undefined,
);
