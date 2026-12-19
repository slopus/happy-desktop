import type { ReactNode } from "react";
import {
    CloudOnboardingChatThemes,
    type CloudOnboardingChatTheme,
} from "../../src/CloudOnboardingChatThemes";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-411";

/** The dock's lane: the 640px column less its gutters. */
const LANE_WIDTH = 592;
const noop = () => undefined;

const SYNCED: readonly CloudOnboardingChatTheme[] = [
    { id: "system", label: "System" },
    { id: "light", label: "Light" },
    { id: "dark", label: "Dark" },
];

/** The onboarding sky, still, behind the picker, as wide as the chat's lane. */
function Sheet(props: {
    readonly mode: "light" | "dark";
    readonly screen: string;
    readonly children: ReactNode;
}) {
    return (
        <ThemeScope mode={props.mode}>
            <div
                data-appearance={props.mode}
                data-backdrop="sky"
                data-screen={props.screen}
                style={{ position: "relative", display: "flex", overflow: "hidden", margin: -32 }}
            >
                <div aria-hidden className="happy-onboarding-sky" data-appearance={props.mode} />
                <div
                    style={{
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        gap: 32,
                        boxSizing: "content-box",
                        width: LANE_WIDTH,
                        padding: 32,
                        color: "var(--onboarding-foreground)",
                    }}
                >
                    {props.children}
                </div>
            </div>
        </ThemeScope>
    );
}

function Cell(props: {
    readonly name: string;
    readonly detail: string;
    readonly children: ReactNode;
}) {
    return (
        <div data-picker={props.name} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span
                style={{
                    color: "var(--onboarding-muted)",
                    font: "600 12px/16px var(--happy-font-ui)",
                }}
            >
                {props.name}
                <span style={{ fontWeight: 400 }}> · {props.detail}</span>
            </span>
            <div style={{ display: "flex" }}>{props.children}</div>
        </div>
    );
}

function States(props: { readonly mode: "light" | "dark" }) {
    return (
        <Sheet mode={props.mode} screen={`themes-${props.mode}`}>
            <Cell detail="the app follows the system: its tile is chosen" name="system">
                <CloudOnboardingChatThemes
                    onChoose={noop}
                    onPick={noop}
                    shown="system"
                    themes={SYNCED}
                />
            </Cell>
            <Cell detail="the choice moved: only the ring, the dot and the words" name="dark">
                <CloudOnboardingChatThemes
                    onChoose={noop}
                    onPick={noop}
                    shown="dark"
                    themes={SYNCED}
                />
            </Cell>
        </Sheet>
    );
}

export function CloudOnboardingChatThemesPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The onboarding chat's theme picker: a radio group of tiles, each a miniature of Happy in that look, over one button that keeps the chosen one. One size whatever is chosen: 160 high, tiles 136 by 104."
            title="CloudOnboardingChatThemes"
        >
            <Specimen
                detail="on the light sky · chosen, and moved"
                label="States, light"
                number="01"
                stage="surface"
            >
                <States mode="light" />
            </Specimen>
            <Specimen
                detail="on the dark sky · the same two"
                label="States, dark"
                number="02"
                stage="surface"
            >
                <States mode="dark" />
            </Specimen>
        </ComponentPage>
    );
}
