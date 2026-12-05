import type { ReactNode } from "react";
import {
    CloudServerAccessScreen,
    type CloudServerAccessState,
} from "../../src/CloudServerAccessScreen";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-374";

const noop = () => undefined;

/** The window Happy opens at, and the smallest one it allows. */
const windows = [
    { id: "default", width: 1280, height: 792 },
    { id: "minimum", width: 760, height: 670 },
] as const;

const screens: readonly {
    access: CloudServerAccessState;
    appearance: "dark" | "light";
    id: string;
    label: string;
}[] = [
    { access: "waitlisted", appearance: "light", id: "waitlisted-light", label: "On the waitlist" },
    { access: "waitlisted", appearance: "dark", id: "waitlisted-dark", label: "On the waitlist" },
    { access: "banned", appearance: "light", id: "banned-light", label: "Suspended" },
    { access: "banned", appearance: "dark", id: "banned-dark", label: "Suspended" },
];

/** The screen is drawn in a server's place, so its specimen is that place's box. */
function Place(props: { children: ReactNode }) {
    return (
        <div style={{ display: "flex", height: "100%", position: "relative", width: "100%" }}>
            {props.children}
        </div>
    );
}

export function CloudServerAccessScreenPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A Happy Cloud server that will not let its member in, in that server's place: on its waitlist (asked again every 15 s while shown and when the window comes back, gone once it lets them in) or suspended. No way back on the screen itself (the sidebar is the way elsewhere), ⋯ with Get help in the top-right corner. The person stays signed in."
            title="CloudServerAccessScreen"
        >
            {windows.flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    return (
                        <FullScreenSpecimen
                            key={`${window.id}-${screen.id}`}
                            detail={`${String(window.width)} × ${String(window.height)} · ${window.id} window · ${screen.appearance}`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${String(window.width)}x${String(window.height)}`}
                            window={window}
                        >
                            <ThemeScope mode={screen.appearance}>
                                <Place>
                                    <CloudServerAccessScreen
                                        access={screen.access}
                                        appearance={screen.appearance}
                                        {...(screen.access === "waitlisted"
                                            ? { email: "you@x.com", handle: "acme" }
                                            : {})}
                                        onExternalOpen={noop}
                                    />
                                </Place>
                            </ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
