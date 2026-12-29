import { createContext, useCallback, useContext } from "react";
import type { HappyAgentSettingId } from "./happyAgentSettingIds";
import { useHappyAgentSettingFound } from "./happyAgentSettingSearch";

/** The setting a `happy://settings/<page>?setting=<id>` link opened the page on. */
export interface HappyAgentLinkedSetting {
    /** As the link names it, which may be no setting this page has. */
    readonly id: string;
    /** When it was opened, so opening one link again brings its setting back into view. */
    readonly at: number;
}

export const HappyAgentLinkedSettingContext = createContext<HappyAgentLinkedSetting | undefined>(
    undefined,
);

/**
 * What the element that is one setting carries. Where a link named the setting,
 * the element comes into view as it is drawn, however late that is, and is
 * marked a moment; opening the link again does both again. In a search of the
 * settings it hides while `texts`, what the setting says of itself, do not match.
 */
export function useHappyAgentSettingElement(
    setting: HappyAgentSettingId | undefined,
    texts: readonly (string | undefined)[],
) {
    const found = useHappyAgentSettingFound(texts);
    const linked = useContext(HappyAgentLinkedSettingContext);
    const linkedAt = setting !== undefined && linked?.id === setting ? linked.at : undefined;
    const linkedAttach = useCallback(
        (element: HTMLElement | null) => {
            // A setting its page repeats, once for each connection, opens on the first.
            const first = document.querySelector(`[data-setting-linked="${linkedAt}"]`);
            if (element === null || element !== first) return;
            // Laid out without the mark, it plays from its start once back.
            element.style.animation = "none";
            const tall = element.offsetHeight > window.innerHeight / 2;
            element.scrollIntoView({ block: tall ? "start" : "center" });
            element.style.animation = "";
        },
        [linkedAt],
    );
    return {
        "data-setting": setting,
        "data-setting-hidden": setting === undefined || found ? undefined : "",
        "data-setting-linked": linkedAt,
        ref: linkedAt === undefined ? undefined : linkedAttach,
    };
}
