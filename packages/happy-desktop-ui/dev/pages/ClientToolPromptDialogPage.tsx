import type { ReactNode } from "react";
import {
    ClientToolPromptDialog,
    type ClientToolPromptDialogProps,
} from "../../src/ClientToolPromptDialog";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-422";

const WINDOW = { height: 760, width: 1100 } as const;
const noop = () => undefined;

/** Contains the fixed overlay inside its window-sized viewport. */
function frame(mode: ThemeMode, children: ReactNode) {
    return (
        <ThemeScope mode={mode}>
            <div
                style={{
                    background: "var(--groupped-background)",
                    height: "100%",
                    overflow: "hidden",
                    position: "relative",
                    transform: "translateZ(0)",
                    width: "100%",
                }}
            >
                {children}
            </div>
        </ThemeScope>
    );
}

const PAGE = {
    attended: true,
    conversation: "Compare the two hosting plans",
    words: {
        title: "Open this web page?",
        detail: {
            kind: "address",
            label: "Address",
            value: "https://example.com/pricing?plan=team",
        },
    },
} as const;

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    readonly mode: ThemeMode;
    readonly props: Omit<ClientToolPromptDialogProps, "onAllowAlways" | "onAllowOnce" | "onDeny">;
}[] = [
    { label: "Web page", detail: "light", mode: "light", props: PAGE },
    { label: "Web page dark", detail: "dark", mode: "dark", props: PAGE },
    {
        label: "Long address",
        detail: "the whole address wraps, then scrolls in its own box; several servers",
        mode: "light",
        props: {
            ...PAGE,
            server: "Example Engineering",
            words: {
                ...PAGE.words,
                detail: {
                    ...PAGE.words.detail,
                    value: `https://accounts.example.com.login.example.net/${"continue/".repeat(60)}`,
                },
            },
        },
    },
    {
        label: "Unattended",
        detail: "work running on its own can never be always allowed; no title was read",
        mode: "light",
        props: {
            attended: false,
            words: {
                title: "Add this to a draft?",
                note: "It goes in the message box. Nothing is sent.",
                detail: {
                    kind: "text",
                    label: "Text",
                    value: "Hi team,\n\nThe nightly report is ready.\n\n- 3 regressions\n- 12 fixes",
                },
            },
        },
    },
];

export function ClientToolPromptDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Asks before an agent acts in the person's own app. The question is Happy's; everything an agent wrote is framed under its label. Focus opens on Close, never on a button that allows."
            title="ClientToolPromptDialog"
        >
            {SPECIMENS.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={`480px card · centered · ${specimen.detail}`}
                        key={specimen.label}
                        label={specimen.label}
                        number={number}
                        screen={`${number}-${specimen.label.toLowerCase().replaceAll(" ", "-")}`}
                        window={WINDOW}
                    >
                        {frame(
                            specimen.mode,
                            <ClientToolPromptDialog
                                {...specimen.props}
                                onAllowAlways={noop}
                                onAllowOnce={noop}
                                onDeny={noop}
                            />,
                        )}
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
