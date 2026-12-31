import { useState } from "react";
import { Composer, ComposerLinksHomeContext } from "../../src/Composer";
import type { ComposerLinksHome } from "../../src/composerDraft";
import { QuestWriter } from "../../src/pages/quests/QuestWriter";
import { questHostFixture } from "../questFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-012c";

const home: ComposerLinksHome = {
    instanceId: "abcdefghijklmnopqrstuvwx",
    webOrigin: "https://acme.happybases.com",
};
const web = home.webOrigin;
const share = `https://link.happy.page/#1/${home.instanceId}`;

const kinds = [
    `[Release checklist](${web}/agents/agt_release)`,
    `[Launch plan](${share}/agents/agt_plan)`,
    `[Roadmap](${web}/artifacts/art_roadmap?version=2)`,
    `[Signups](${web}/spaces/spc_signups)`,
    `[Brand vault](${web}/surfaces/srf_brand)`,
    `[logo.svg](${web}/surfaces/srf_brand/files/logo.svg)`,
    "[Nina Ortiz](happy://users/u_nina)",
    `[#launch](${web}/surfaces/srf_launch)`,
    `[Ship the beta](${web}/quests/q_launch/nodes/m_beta)`,
    `[General](happy://settings/general)`,
].join(" ");

const wrapped = `Ada asked everyone to read [Quarterly planning notes for the design and research teams](${web}/agents/agt_notes) before Thursday and then compare [Budget forecast for the second half of the year](${share}/artifacts/art_budget) and tell [Nina Ortiz](happy://users/u_nina).`;

const plain = `The [public docs](https://example.com/agents/one), another server's [plan](https://other.happybases.com/agents/agt_x) and \`[code](${web}/agents/agt_x)\` stay text. [This plan](${web}/agents/agt_plan) is a chip.`;

function Draft(props: { initial: string; testid: string }) {
    const [value, setValue] = useState(props.initial);
    return (
        <div
            data-value={value}
            data-testid={`${props.testid}-value`}
            style={{ display: "flex", flex: 1, flexDirection: "column", padding: 24 }}
        >
            <ComposerLinksHomeContext value={home}>
                <Composer
                    data-testid={props.testid}
                    onSend={() => undefined}
                    onValueChange={setValue}
                    placeholder="Message"
                    value={value}
                />
            </ComposerLinksHomeContext>
        </div>
    );
}

function QuestDraft() {
    const [text, setText] = useState(wrapped);
    return (
        <div
            data-testid="chips-quest-value"
            data-value={text}
            style={{ display: "flex", flex: 1, flexDirection: "column", padding: 24 }}
        >
            <ComposerLinksHomeContext value={home}>
                <QuestWriter
                    data-testid="chips-quest"
                    host={questHostFixture}
                    label="Post an update"
                    onSubmit={() => undefined}
                    onTextChange={setText}
                    placeholder="Post an update"
                    sendable
                    submitLabel="Post"
                    text={text}
                />
            </ComposerLinksHomeContext>
        </div>
    );
}

const drafts = [
    {
        label: "Kinds",
        detail: "A task, document, artifact, Space, vault, file, person, channel and settings page.",
        screen: "chips-kinds",
        initial: kinds,
    },
    {
        label: "Wrapped",
        detail: "A chip cut by a line's end keeps its tint and corners on both lines.",
        screen: "chips-wrapped",
        initial: wrapped,
    },
    {
        label: "Not chips",
        detail: "Ordinary web links, other servers' links and links in code stay as written.",
        screen: "chips-plain",
        initial: plain,
    },
];

export function ComposerLinkChipsPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Composer link chips"
            width={1000}
            summary="Every labelled link to a thing on this server is one chip in a draft, however the link is written: inside the app, into the server's web app, or as a share link. The Markdown is kept as it was."
        >
            {drafts.map((draft, index) => (
                <FullScreenSpecimen
                    detail={draft.detail}
                    key={draft.screen}
                    label={draft.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={draft.screen}
                    window={{ width: 720, height: 220 }}
                >
                    <Draft initial={draft.initial} testid={draft.screen} />
                </FullScreenSpecimen>
            ))}
            <FullScreenSpecimen
                detail="Updates, posts, comments and replies of a quest: the same chips."
                label="Quest writer"
                number="04"
                screen="chips-quest"
                window={{ width: 720, height: 220 }}
            >
                <QuestDraft />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
