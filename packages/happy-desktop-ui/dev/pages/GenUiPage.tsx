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
    genUiComputeApprovalCardEntry,
    genUiInlineAgentId,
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
    // Decides nothing: a press answers as the server would, after a moment.
    const [decisions, setDecisions] = useState<
        ReadonlyMap<string, ReadonlyMap<string, HappyAgentGenUiActionResult>>
    >(new Map());
    const decision = (
        callId: string,
        element: string,
        outcome: HappyAgentGenUiActionResult["outcome"],
    ): HappyAgentGenUiActionResult => ({
        toolCall: { agentId: genUiInlineAgentId, callId },
        element,
        kind: "compute_approval",
        title: "laptop",
        userId: "blueprint",
        at: 1,
        messageId: null,
        outcome,
    });
    const told = new Map<string, ReadonlyMap<string, HappyAgentGenUiActionResult>>([
        [
            "join-approved",
            new Map([
                [
                    "approve",
                    decision("join-approved", "approve", {
                        type: "success",
                        approval: {
                            computerId: "computer",
                            agentId: genUiInlineAgentId,
                            state: "approved",
                        },
                    }),
                ],
            ]),
        ],
        [
            "join-denied",
            new Map([
                [
                    "deny",
                    decision("join-denied", "deny", {
                        type: "success",
                        approval: {
                            computerId: "computer",
                            agentId: genUiInlineAgentId,
                            state: "denied",
                        },
                    }),
                ],
            ]),
        ],
        [
            "join-failed",
            new Map([
                [
                    "approve",
                    decision("join-failed", "approve", {
                        type: "failure",
                        code: "no_request",
                        message: "The agent no longer asks to join this computer.",
                    }),
                ],
            ]),
        ],
        ...decisions,
    ]);
    const joinHost = (supported: boolean): GenUiMessageHost => ({
        actionsSupported: new Set([
            "open",
            "copy",
            "team_computers",
            ...(supported ? (["compute_approval"] as const) : []),
        ]),
        onAction: report,
        computeApprovals: {
            decide: async (source, element) => {
                const callId = source.toolCall?.callId;
                if (!callId) return;
                await new Promise((resolve) => setTimeout(resolve, 600));
                // No answer came back: nothing is marked, and either answer may be pressed again.
                if (callId === "join-offline")
                    throw new Error("Happy Cloud can’t be reached. Check your connection.");
                if (callId === "join-refused") {
                    const message = "Only the computer's owner can answer this request.";
                    setDecisions((current) =>
                        new Map(current).set(
                            callId,
                            new Map([
                                [
                                    element,
                                    decision(callId, element, {
                                        type: "failure",
                                        code: "not_owner",
                                        message,
                                    }),
                                ],
                            ]),
                        ),
                    );
                    throw new Error(message);
                }
                setDecisions((current) =>
                    new Map(current).set(
                        callId,
                        new Map([
                            [
                                element,
                                decision(callId, element, {
                                    type: "success",
                                    approval: {
                                        computerId: "computer",
                                        agentId: genUiInlineAgentId,
                                        state: element === "approve" ? "approved" : "denied",
                                    },
                                }),
                            ],
                        ]),
                    ),
                );
            },
        },
        teamComputers: { ask: () => new Promise((resolve) => setTimeout(resolve, 600)) },
        results: (source) => told.get(source.toolCall?.callId ?? "") ?? new Map(),
    });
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
                detail="A pending join_computer's card, shown to the computer's owner: Approve and Deny answer through the call, and Configure team computers explains them."
                entry={genUiComputeApprovalCardEntry("join-pending")}
                host={joinHost(true)}
                label="Join card"
                name="inline-join-card"
                number="00d"
            />
            <InlineCard
                detail="The owner approved: the pressed button says so, and the other rests."
                entry={genUiComputeApprovalCardEntry("join-approved")}
                host={joinHost(true)}
                label="Join card, approved"
                name="inline-join-card-approved"
                number="00e"
            />
            <InlineCard
                detail="The owner denied the agent."
                entry={genUiComputeApprovalCardEntry("join-denied")}
                host={joinHost(true)}
                label="Join card, denied"
                name="inline-join-card-denied"
                number="00f"
            />
            <InlineCard
                detail="The server answered with a failure: every answer rests, and the pressed one keeps its mark."
                entry={genUiComputeApprovalCardEntry("join-failed")}
                host={joinHost(true)}
                label="Join card, failed"
                name="inline-join-card-failed"
                number="00g"
            />
            <InlineCard
                detail="A server that doesn't report computeApprovalActions: Approve and Deny are drawn disabled."
                entry={genUiComputeApprovalCardEntry("join-unsupported")}
                host={joinHost(false)}
                label="Join card, older server"
                name="inline-join-card-unsupported"
                number="00h"
            />
            <InlineCard
                detail="Press Approve: someone other than the owner answered, so a dialog says why and the answers rest."
                entry={genUiComputeApprovalCardEntry("join-refused")}
                host={joinHost(true)}
                label="Join card, refused"
                name="inline-join-card-refused"
                number="00i"
            />
            <InlineCard
                detail="Press Approve: the answer was lost on the way, so a dialog says why and both answers can be pressed again."
                entry={genUiComputeApprovalCardEntry("join-offline")}
                host={joinHost(true)}
                label="Join card, connection lost"
                name="inline-join-card-offline"
                number="00j"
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
