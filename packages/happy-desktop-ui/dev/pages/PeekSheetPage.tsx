import type { ReactNode } from "react";
import { agentAuthor, happyAgentOwnerAuthor } from "happy-desktop-state";
import { Avatar } from "../../src/Avatar";
import { Button } from "../../src/Button";
import { ConversationView } from "../../src/ConversationView";
import { EmptyState } from "../../src/EmptyState";
import { FileEditor } from "../../src/FileEditor";
import { PaneHeader, type PaneHeaderChrome } from "../../src/PaneControls";
import { PeekSheet } from "../../src/PeekSheet";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { useDocumentAlone } from "./documentFixtures";
import { DOCUMENT_USER, PLAN_MARKDOWN, PRICING_ENTRIES } from "./taskLayoutFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-379";

const noop = () => undefined;
/** A peek names its thing in one row, as a pane with one tab does. */
const CHROME: PaneHeaderChrome = { layout: "lone" };
const SIGN_PS1 = `# Signs the Windows installer before it is uploaded.
param([string]$Installer)

$cert = Get-ChildItem Cert:\\CurrentUser\\My -CodeSigningCert | Select-Object -First 1
Set-AuthenticodeSignature -FilePath $Installer -Certificate $cert \`
    -TimestampServer "http://timestamp.digicert.com"
`;

export type PeekShows = "document" | "file" | "chat";

function PlanDocument() {
    const window = useDocumentAlone(PLAN_MARKDOWN, DOCUMENT_USER);
    return (
        // A document reads down the content column, as the artifact viewer marks it.
        <PaneHeader
            chrome={CHROME}
            data-column="collaborative"
            label="Launch plan"
            mark={<Avatar initials="QA" size="xs" />}
            title="Launch plan"
            tools={
                <Button aria-label="Copy link" icon="link" iconOnly size="small" variant="ghost" />
            }
        >
            <HappyAgentDocumentSurfacePage
                content={{
                    kind: "live",
                    ydoc: window.ydoc,
                    user: window.user,
                    presence: window.presence,
                    onPresence: window.onPresence,
                    sync: "saved",
                }}
                focusOnType={false}
            />
        </PaneHeader>
    );
}

export function PeekShown(props: {
    readonly shows: PeekShows;
    readonly scope: string;
    /** The pane chrome the view draws its own row with, where it is a pane's tab. */
    readonly chrome?: PaneHeaderChrome;
}) {
    if (props.shows === "document") return <PlanDocument />;
    if (props.shows === "file")
        return (
            <FileEditor
                onDownload={noop}
                onValueChange={noop}
                onWrapChange={noop}
                pane={props.chrome ?? CHROME}
                path="release/windows/sign.ps1"
                value={SIGN_PS1}
            />
        );
    // A peeked chat is its transcript alone: it is read here, and written to
    // where it is kept.
    return (
        <ConversationView
            agentAuthor={agentAuthor}
            conversationId={`${props.scope}-pricing`}
            entries={PRICING_ENTRIES}
            running={false}
            style={{ flex: "1 1 auto", minWidth: 0 }}
            viewerId={happyAgentOwnerAuthor.id}
        />
    );
}

/** A pane with a peek over it: the pane is any positioned box. */
function Frame(props: {
    readonly mode: "light" | "dark";
    readonly children: ReactNode;
    readonly split?: boolean;
    readonly label: string;
}) {
    return (
        <ThemeScope mode={props.mode}>
            <div
                style={{
                    background: "var(--surface)",
                    border: "1px solid var(--divider)",
                    display: "flex",
                    height: "560px",
                    position: "relative",
                    width: "880px",
                }}
            >
                <EmptyState icon="chat" size="panel" title="Main" />
                <PeekSheet
                    label={props.label}
                    onClose={noop}
                    onMain={noop}
                    {...(props.split === false ? {} : { onSplit: noop })}
                >
                    {props.children}
                </PeekSheet>
            </div>
        </ThemeScope>
    );
}

const SPECIMENS: readonly {
    readonly shows: PeekShows;
    readonly label: string;
    readonly detail: string;
    readonly split?: boolean;
}[] = [
    {
        shows: "document",
        label: "Launch plan",
        detail: "a document, drawn by the view a pane draws it with; Close, Make it main (⌘O) and Open in split stand beside the sheet's top right",
    },
    {
        shows: "file",
        label: "sign.ps1",
        detail: "a file, with the editor's own row; a reference's lines would be marked in the peek alone",
    },
    {
        shows: "chat",
        label: "Pricing FAQ",
        detail: "an agent's chat that is not one of the task's: its live transcript and no composer, and no Open in split, since a task's side holds only its own chats",
        split: false,
    },
];

export function PeekSheetPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A quick look at something a transcript shows, without opening it for good: the pane dims behind an inset sheet, and three round buttons stand beside its top right. It has no header or Back of its own; the window's Back and Forward walk it. Over a pane, it moves nothing under it."
            title="Peek sheet"
            width={976}
        >
            {(["light", "dark"] as const).flatMap((mode, modeIndex) =>
                SPECIMENS.map((specimen, index) => (
                    <Specimen
                        detail={specimen.detail}
                        key={`${mode}-${specimen.shows}`}
                        label={`${specimen.label}, ${mode}`}
                        number={`L-${String(modeIndex * SPECIMENS.length + index + 1).padStart(2, "0")}`}
                        stage="app"
                    >
                        <div style={{ padding: "24px" }}>
                            <Frame label={specimen.label} mode={mode} split={specimen.split}>
                                <PeekShown
                                    scope={`${mode}-${specimen.shows}`}
                                    shows={specimen.shows}
                                />
                            </Frame>
                            <DimensionRule label="sheet inset 16 · button lane 56 · buttons round, gap 8 · radius shell · the pane dims behind" />
                        </div>
                    </Specimen>
                )),
            )}
        </ComponentPage>
    );
}
