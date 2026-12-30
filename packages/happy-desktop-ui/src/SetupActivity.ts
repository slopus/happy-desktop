import { createContext } from "react";

export interface SetupOption {
    readonly kind: "plugin" | "secret" | "mixed";
    readonly action: "plugin" | "plugin_configure" | "secret" | "cluster_secret" | "link" | "other";
    readonly index: number;
}

/** Configuration controls only. The card key stays local to the window. */
export interface SetupActivity {
    optionObserve(cardKey: string, option: SetupOption, button: HTMLButtonElement): () => void;
    optionClicked(cardKey: string, option: SetupOption): void;
    plugin(
        step:
            | "install_opened"
            | "configure_opened"
            | "fields_selected"
            | "oauth_selected"
            | "guide_opened"
            | "oauth_link"
            | "oauth_browser"
            | "active"
            | "blocked"
            | "closed",
    ): void;
    secretStarted(): (
        step: "form_opened" | "open_failed" | "closed" | "save_started" | "save_failed" | "saved",
    ) => void;
}

export const SetupActivityContext = createContext<SetupActivity | undefined>(undefined);
