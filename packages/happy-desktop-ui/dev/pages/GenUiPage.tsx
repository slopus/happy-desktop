import { Suspense, use, useState } from "react";
import type { GenUiAction } from "../../src/genUi/genUiRender";
import { GenUiRenderView } from "../../src/genUi/GenUiRenderView";
import {
    GEN_UI_SCREEN_WIDTH,
    GenUiScreen,
    genUiFixtureRead,
    genUiFixtures,
    type GenUiFixture,
} from "../genUiFixtures";
import { ComponentPage, Specimen } from "../kit";
import { WindowOverlayHostContext } from "../../src/WindowOverlay";
import { ConversationView } from "../../src/ConversationView";
import {
    genUiLinkCardEntry,
    genUiMessageEntry,
    genUiPictureCardEntry,
    genUiSecretCardEntry,
} from "../genUiMessageFixture";
import type { GenUiMessageHost } from "../../src/genUi/GenUiMessage";
import type { HappyAgentGenUiActionResult } from "happy-desktop-state";

export const componentNumber = "C-342";

type Reported = (elementKey: string, action: GenUiAction) => void;

function Fixture(props: { fixture: GenUiFixture; index: number; onAction: Reported }) {
    const { fixture } = props;
    const document = fixture.document;
    const failed = "error" in document;
    return (
        <Specimen
            detail={failed ? `Could not read: ${document.error}` : (document.fallback ?? "")}
            label={fixture.name}
            number={String(props.index + 1).padStart(2, "0")}
            stage="surface"
        >
            {failed ? null : (
                <GenUiScreen name={fixture.name}>
                    <GenUiRenderView
                        document={document}
                        fileUrl={fixture.fileUrl}
                        onAction={props.onAction}
                        still
                    />
                </GenUiScreen>
            )}
        </Specimen>
    );
}

function Fixtures(props: { picked: readonly GenUiFixture[]; onAction: Reported }) {
    const fixtures = props.picked.length > 0 ? props.picked : use(genUiFixtures);
    return fixtures.map((fixture, index) => (
        <Fixture
            fixture={fixture}
            index={index}
            key={`${index}-${fixture.name}`}
            onAction={props.onAction}
        />
    ));
}

/** One inline card in a conversation of its own, as a reply shows it. */
function InlineCard(props: {
    name: string;
    label: string;
    detail: string;
    number: string;
    entry: Parameters<typeof ConversationView>[0]["entries"][number];
    host: GenUiMessageHost;
}) {
    const [lane, setLane] = useState<HTMLElement | null>(null);
    return (
        <Specimen detail={props.detail} label={props.label} number={props.number} stage="surface">
            <GenUiScreen name={props.name}>
                {/* A window of its own, with the overlay lane a shell gives: the secret form covers it. */}
                <div style={{ display: "flex", height: 560, transform: "translateZ(0)" }}>
                    <WindowOverlayHostContext value={lane}>
                        <ConversationView
                            conversationId={`blueprint-${props.name}`}
                            entries={[props.entry]}
                            dock={null}
                            genUi={props.host}
                        />
                    </WindowOverlayHostContext>
                    <div ref={setLane} />
                </div>
            </GenUiScreen>
        </Specimen>
    );
}

export function GenUiPage() {
    const [picked, setPicked] = useState<readonly GenUiFixture[]>([]);
    const [reported, setReported] = useState("No action yet");
    const [saved, setSaved] = useState<ReadonlyMap<string, HappyAgentGenUiActionResult>>(new Map());
    const report = (key: string, action: GenUiAction) =>
        setReported(`${key} → ${JSON.stringify(action)}`);
    // Saves nothing: a save marks the element done, as the server's answer would.
    const secretHost: GenUiMessageHost = {
        actionsSupported: new Set(["message", "open", "copy", "cluster_secret"]),
        onAction: report,
        clusterSecrets: {
            formOpen: async (source, element) => {
                const save = async (title: string) => {
                    if (!source.toolCall) return;
                    setSaved(
                        new Map([
                            [
                                element,
                                {
                                    toolCall: source.toolCall,
                                    element,
                                    kind: "cluster_secret",
                                    title,
                                    userId: "blueprint",
                                    at: Date.now(),
                                    messageId: null,
                                    outcome: { type: "success", secret: { id: "s1" } },
                                },
                            ],
                        ]),
                    );
                };
                return {
                    owners: ["team", "me"],
                    secret: undefined,
                    create: (input) => save(input.name),
                    update: async () => {},
                    ownerUpdate: async () => {},
                };
            },
        },
        results: () => saved,
    };
    const linkHost: GenUiMessageHost = {
        actionsSupported: new Set(["message", "open", "copy"]),
        onAction: report,
    };
    return (
        <ComponentPage
            number={componentNumber}
            title="Gen UI"
            summary="A Gen UI render document, as the daemon compiles it, drawn from its primitives as part of a reply. Actions are reported, not run: the last one shows above the documents. Shows the built-in reference documents, or any documents named with ?documents=<directory URL> (listed by its index.json) or ?document=<URL>, or picked below."
            width={GEN_UI_SCREEN_WIDTH + 96}
        >
            <label style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <span>Render local documents</span>
                <input
                    accept=".json,application/json"
                    multiple
                    onChange={(event) => {
                        const files = [...(event.currentTarget.files ?? [])].sort((left, right) =>
                            left.name.localeCompare(right.name),
                        );
                        void Promise.all(
                            files.map(async (file) =>
                                genUiFixtureRead(
                                    file.name.replace(/(\.render)?\.json$/u, ""),
                                    await file.text(),
                                ),
                            ),
                        ).then(setPicked);
                    }}
                    type="file"
                />
            </label>
            <p>{`Last action: ${reported}`}</p>
            <Specimen
                label="Direct message"
                detail="A gen_ui tool result without an artifact catalog or file lookup."
                number="00"
                stage="surface"
            >
                <div style={{ display: "flex", height: 400, width: GEN_UI_SCREEN_WIDTH }}>
                    <ConversationView
                        conversationId="blueprint-direct-gen-ui"
                        entries={[genUiMessageEntry]}
                        dock={null}
                        genUi={{
                            actionsSupported: new Set(["message", "open", "copy"]),
                            onAction: (key, action) =>
                                setReported(`${key} → ${JSON.stringify(action)}`),
                        }}
                    />
                </div>
            </Specimen>
            <InlineCard
                detail="request_secret's card shown on its own call: its button opens the native secret form and saves through the call."
                entry={genUiSecretCardEntry}
                host={secretHost}
                label="Inline secret card"
                name="inline-secret-card"
                number="00a"
            />
            <InlineCard
                detail="A gen_ui card whose picture is the call's media/0, with its thumbhash as the placeholder."
                entry={genUiPictureCardEntry}
                host={linkHost}
                label="Card with a picture"
                name="inline-picture-card"
                number="00b"
            />
            <InlineCard
                detail="Markdown links and open buttons naming Happy links: an artifact, a file at a line, an agent."
                entry={genUiLinkCardEntry}
                host={linkHost}
                label="Card with Happy links"
                name="inline-link-card"
                number="00c"
            />
            <Suspense fallback={<p>Loading documents…</p>}>
                <Fixtures
                    onAction={(elementKey, action) =>
                        setReported(`${elementKey} → ${JSON.stringify(action)}`)
                    }
                    picked={picked}
                />
            </Suspense>
        </ComponentPage>
    );
}
