import { plural, source } from "../../message.js";

/**
 * Words the whole app shares: the everyday actions and states that read the
 * same wherever they appear. Anything that depends on its screen for its
 * meaning belongs in that screen's namespace, even when the English matches.
 */
export default source({
    /**
     * The generic name of a server's Chief of Staff, for where its own name is
     * not known yet. Everywhere else it is called by its own name.
     */
    chiefOfStaff: "Chief of Staff",
    action: {
        add: "Add",
        apply: "Apply",
        back: "Back",
        cancel: "Cancel",
        close: "Close",
        confirm: "Confirm",
        connect: "Connect",
        continue: "Continue",
        copy: "Copy",
        copyLink: "Copy link",
        create: "Create",
        delete: "Delete",
        disconnect: "Disconnect",
        dismiss: "Dismiss",
        done: "Done",
        download: "Download",
        edit: "Edit",
        next: "Next",
        open: "Open",
        remove: "Remove",
        rename: "Rename",
        retry: "Retry",
        save: "Save",
        search: "Search",
        send: "Send",
        share: "Share",
        showLess: "Show less",
        showMore: "Show more",
        signIn: "Sign in",
        signOut: "Sign out",
        skip: "Skip",
        start: "Start",
        stop: "Stop",
        tryAgain: "Try again",
        undo: "Undo",
    },
    state: {
        copied: "Copied",
        loading: "Loading…",
        saving: "Saving…",
        saved: "Saved",
        notSaved: "Not saved",
        on: "On",
        off: "Off",
        none: "None",
        optional: "Optional",
        unknown: "Unknown",
        failed: "That didn't go through",
    },
    word: {
        more: "More",
        settings: "Settings",
        name: "Name",
        description: "Description",
        today: "Today",
        yesterday: "Yesterday",
    },
    count: {
        items: plural({ one: "{count} item", other: "{count} items" }),
        files: plural({ one: "{count} file", other: "{count} files" }),
        messages: plural({ one: "{count} message", other: "{count} messages" }),
    },
    language: {
        title: "Language",
        description: "Words, dates and numbers in the app",
        system: "System",
        systemWith: "System ({language})",
    },
});
