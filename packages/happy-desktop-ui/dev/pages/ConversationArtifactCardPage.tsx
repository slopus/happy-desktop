import {
    ConversationArtifactCard,
    type ConversationArtifactCardProps,
} from "../../src/ConversationArtifactCard";
import { Icon } from "../../src/Icon";
import { ArtifactTypeGlyph } from "../../src/pages/artifacts/artifactPresentation";
import { ComponentPage, Specimen } from "../kit";
import { pyramidUrl } from "./modelFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-394";

const noop = () => undefined;
/* Each picture by its own literal address, which the bundler serves as it is. */
const REVENUE = new URL("../assets/feed-cover-revenue.webp", import.meta.url).href;
const LAUNCH = new URL("../assets/artifact-picture-launch.webp", import.meta.url).href;
const COAST = new URL("../assets/genui/assets/coast.jpg", import.meta.url).href;

/** Each card as a reply would hold it, in a column as wide as a reply's. */
const CARDS: readonly { readonly label: string; readonly card: ConversationArtifactCardProps }[] = [
    {
        label: "3D model, drawn live",
        card: {
            title: "Stepped pyramid",
            glyph: <ArtifactTypeGlyph size={18} type="model" />,
            version: 1,
            meta: ["3D model"],
            model: { url: pyramidUrl, format: "stl", name: "pyramid.stl" },
            onOpen: noop,
        },
    },
    {
        label: "Link to a computer's localhost",
        card: {
            title: "Sales dashboard",
            glyph: <Icon name="computer" size={20} />,
            meta: ["On Studio PC", "http://localhost:3000/"],
            openLabel: "Open",
            onOpen: noop,
        },
    },
    {
        label: "Wide cover",
        card: {
            title: "Q3 revenue review",
            glyph: <ArtifactTypeGlyph size={18} type="html" />,
            version: 4,
            meta: ["Web page"],
            preview: { url: REVENUE, thumbhash: null, fit: "cover" },
            onOpen: noop,
        },
    },
    {
        label: "Square cover, whole in the 16:9 box",
        card: {
            title: "Launch checklist",
            glyph: <ArtifactTypeGlyph size={18} type="markdown" />,
            version: 3,
            meta: ["Markdown", "Opens version 2"],
            preview: { url: LAUNCH, thumbhash: null, fit: "contain" },
            onOpen: noop,
        },
    },
    {
        label: "An image's own preview",
        card: {
            title: "Coast at dusk",
            glyph: <ArtifactTypeGlyph size={18} type="image" />,
            version: 1,
            meta: ["Image"],
            preview: { url: COAST, thumbhash: null, fit: "cover" },
            onOpen: noop,
        },
    },
    {
        label: "No picture",
        card: {
            title: "Release notes 2.41",
            glyph: <ArtifactTypeGlyph size={18} type="markdown" />,
            version: 2,
            meta: ["Markdown"],
            onOpen: noop,
        },
    },
    {
        label: "App",
        card: {
            title: "Paddle",
            glyph: <Icon name="full-screen" size={18} />,
            version: 1,
            meta: ["Web page", "App"],
            onOpen: noop,
        },
    },
    {
        label: "Long title",
        card: {
            title: "A very long artifact title that runs past the card's edge and is cut short",
            glyph: <ArtifactTypeGlyph size={18} type="document" />,
            version: 12,
            meta: ["File", "Opens version 3"],
            onOpen: noop,
        },
    },
];

export function ConversationArtifactCardPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="An artifact in a reply, drawn as the Artifacts list draws one: its title and version, and what it is. With a picture — its cover, or an image or video's own preview — the picture runs across the top in a 16:9 box; without one, the card is the list's row, led by its glyph's slot. The whole card opens it beside the conversation; nothing expands in the reply."
            title="Conversation artifact card"
        >
            <Specimen
                detail="max 480px wide · 330px with a picture (270px box), 63px without (80×45 slot) · 1px hairline, 10px radius"
                label="States"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 720 }}>
                    {CARDS.map((entry) => (
                        <div
                            key={entry.label}
                            style={{ display: "flex", flexDirection: "column", gap: 6 }}
                        >
                            <small>{entry.label}</small>
                            <ConversationArtifactCard {...entry.card} />
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Deleted or unavailable: nothing to open, so the card is not a control"
                label="Gone"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 720 }}>
                    <ConversationArtifactCard
                        glyph={<ArtifactTypeGlyph size={18} type="html" />}
                        gone
                        meta={["Web page", "Deleted"]}
                        title="Onboarding flow"
                        version={5}
                    />
                    <ConversationArtifactCard
                        glyph={<ArtifactTypeGlyph size={18} type="unknown" />}
                        gone
                        meta={["Artifact", "Unavailable"]}
                        title="Untitled artifact"
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
