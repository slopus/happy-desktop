import { createContext } from "react";
import type { HappyAgentShareTarget } from "happy-desktop-state";
import type { ShareAction } from "./shareMenu";

/**
 * Shares something drawn here, an artifact, a file in a vault, a message's
 * attachment, as its Share menu's row says: copies its link, or opens Send
 * to…. The application supplies it where its server has one; absent, nothing
 * offers Share.
 */
export const ShareOpenContext = createContext<
    ((target: HappyAgentShareTarget, action: ShareAction) => void) | undefined
>(undefined);
