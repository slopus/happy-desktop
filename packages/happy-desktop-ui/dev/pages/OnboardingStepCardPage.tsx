import type { ReactNode } from "react";
import {
    OnboardingStepCard,
    StepCardActions,
    StepCardRow,
    StepCardRows,
    StepCardStatus,
    StepCardSummary,
} from "../../src/OnboardingStepCard";
import { AssistantMark } from "../../src/AssistantMark";
import { ThemeScope } from "../../src/ThemeScope";
import { Ionicon } from "../../src/vectorIcons/VectorIcon";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

export const componentNumber = "C-410";

/** A card in the chat: the 640px column, less its gutters and the face's lane. */
const CARD_WIDTH = 556;
const noop = () => undefined;

/**
 * The onboarding sky, still, behind a sheet of cards: the baked frame the sky
 * shows without WebGL, so the sheet holds no canvas and captures the same
 * every time.
 */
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
                // The stage's own 32px gutter is the sheet's: two cards across fit the workbench.
                style={{ position: "relative", display: "flex", overflow: "hidden", margin: -32 }}
            >
                <div aria-hidden className="happy-onboarding-sky" data-appearance={props.mode} />
                <div
                    style={{
                        position: "relative",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 16,
                        // Two cards across.
                        boxSizing: "content-box",
                        width: CARD_WIDTH * 2 + 16,
                        padding: "24px 12px",
                    }}
                >
                    {props.children}
                </div>
            </div>
        </ThemeScope>
    );
}

/** One card at the chat's width, under the name of the state it shows. */
function Cell(props: {
    readonly card: string;
    readonly state: string;
    readonly detail: string;
    readonly children: ReactNode;
}) {
    return (
        <div
            data-card={props.card}
            data-card-state={props.state}
            style={{ display: "flex", flexDirection: "column", gap: 8, width: CARD_WIDTH }}
        >
            <span
                style={{
                    color: "var(--onboarding-muted)",
                    font: "600 12px/16px var(--happy-font-ui)",
                }}
            >
                {props.state}
                <span style={{ fontWeight: 400 }}> · {props.detail}</span>
            </span>
            <div style={{ display: "flex" }}>{props.children}</div>
        </div>
    );
}

/** The parts composed by hand, as any new step would: the anatomy with nothing hidden. */
function Anatomy(props: { readonly settled?: true }) {
    return (
        <OnboardingStepCard
            footer={
                props.settled ? (
                    <StepCardSummary label="Imported Claude Max (Claude Code)" outcome="done" />
                ) : (
                    <StepCardActions
                        later={{ label: "Skip", onSelect: noop }}
                        primary={{ label: "Primary action", onSelect: noop }}
                        secondary={{ label: "Secondary", onSelect: noop }}
                    />
                )
            }
            mark={<Ionicon name="sparkles-outline" size={20} />}
            state={props.settled ? "done" : "idle"}
            status={
                <StepCardStatus>
                    {props.settled
                        ? "You can change this any time in Settings."
                        : "Optional. You can do this later in Settings."}
                </StepCardStatus>
            }
            step="inference"
            title="Connect your AI"
            why="Use a plan you already pay for, so Happy isn’t another subscription."
        >
            <StepCardRows label="AI accounts" reserve={2}>
                <StepCardRow
                    detail="Subscription (priya@tallyhq.io, Plus) · Codex CLI"
                    label="ChatGPT"
                    mark={<AssistantMark name="openai" size={24} tone="brand" />}
                    {...(props.settled
                        ? { quiet: true }
                        : {
                              end: {
                                  kind: "action" as const,
                                  label: "Import",
                                  onSelect: noop,
                              },
                          })}
                />
                <StepCardRow
                    detail="Sign in with your Claude plan."
                    label="Claude"
                    mark={<AssistantMark name="claude" size={24} tone="brand" />}
                    {...(props.settled
                        ? { quiet: true }
                        : { end: { kind: "action" as const, label: "Connect", onSelect: noop } })}
                />
            </StepCardRows>
        </OnboardingStepCard>
    );
}

const BANDS = [
    "frame · 1px edge + 19px padding = 20px inset on every side · radius 16, 6 where it joins the run",
    "header · 44 · tile 44×44 radius 12, glyph 20 · title 17/24 650 · why 13/20 muted, one line",
    "rows · n × 56 + 1 · mark in the 44px column, glyph ≤ 24 · label 14/20 600 · detail 12/16 · end box 96×28",
    "body, for a step that is not rows · its own height (the phone's code: 176), no rules",
    "status · 20 · 13/20 muted, over the actions · its room is kept while it says nothing",
    "actions or summary · 36 · the quiet ways at the left, the first one’s ink on the words’ edge · primary 168 wide at the right edge · the summary's mark and a waiting spinner stand in the marks column, their words on the buttons' centre line",
    "between bands · 16, and 12 from the status to the actions · words column starts 76 from the frame (20 + 44 + 12)",
];

export function OnboardingStepCardPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The one card every setup step of the onboarding chat is drawn in: a header, rows, a status line and the actions, each band one height in every state, so a card never changes size as its step goes from waiting to done."
            title="OnboardingStepCard"
        >
            {(["light", "dark"] as const).map((mode, index) => (
                <Specimen
                    detail={`${mode} · the four bands and the two columns, composed from the parts by hand`}
                    key={mode}
                    label={`Anatomy · ${mode}`}
                    number={String(index + 1).padStart(2, "0")}
                >
                    <Sheet mode={mode} screen={`anatomy-${mode}`}>
                        <Cell card="anatomy" detail="open" state="idle">
                            <Anatomy />
                        </Cell>
                        <Cell card="anatomy" detail="the summary in the actions' box" state="done">
                            <Anatomy settled />
                        </Cell>
                    </Sheet>
                </Specimen>
            ))}
            <DimensionRule
                label={`${String(CARD_WIDTH)} px in the chat · 1 row: 241 px · 2 rows: 297 px · 3 rows: 353 px`}
            />
            <ul style={{ margin: 0, paddingLeft: 20, font: "12px/20px var(--happy-font-ui)" }}>
                {BANDS.map((band) => (
                    <li key={band}>{band}</li>
                ))}
            </ul>
        </ComponentPage>
    );
}
