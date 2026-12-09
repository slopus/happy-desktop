import { ConversationArtifactCard } from "../../src/ConversationArtifactCard";
import { Icon } from "../../src/Icon";
import { ArtifactTypeGlyph } from "../../src/pages/artifacts/artifactPresentation";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-394";

const noop = () => undefined;
const picture = (name: string) => new URL(`../assets/${name}`, import.meta.url).href;

/** Each card as a reply would hold it, in a column as wide as a reply's. */
const CARDS = [
    {
        label: "Wide cover",
        title: "Q3 revenue review",
        glyph: <ArtifactTypeGlyph size={16} type="html" />,
        preview: { url: picture("feed-cover-revenue.webp"), thumbhash: null },
    },
    {
        label: "Square cover, cropped to the box",
        title: "Launch checklist",
        glyph: <ArtifactTypeGlyph size={16} type="markdown" />,
        preview: { url: picture("artifact-picture-launch.webp"), thumbhash: null },
        status: "Version 2",
    },
    {
        label: "An image's own preview",
        title: "Coast at dusk",
        glyph: <ArtifactTypeGlyph size={16} type="image" />,
        preview: { url: picture("genui/assets/coast.jpg"), thumbhash: null },
    },
    {
        label: "No picture",
        title: "Release notes 2.41",
        glyph: <ArtifactTypeGlyph size={16} type="markdown" />,
    },
    {
        label: "App",
        title: "Paddle",
        glyph: <Icon name="full-screen" size={16} />,
        status: "App",
    },
    {
        label: "Long title",
        title: "A very long artifact title that runs past the card's edge and is cut short",
        glyph: <ArtifactTypeGlyph size={16} type="document" />,
        status: "Version 3",
    },
] as const;

export function ConversationArtifactCardPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="An artifact in a reply: its picture across the top when it has one — its cover, or an image or video's own preview, cropped to a fixed 200px box — over a 44px line of its glyph, title, and status. The whole card opens it beside the conversation; nothing expands in the reply."
            title="Conversation artifact card"
        >
            <Specimen
                detail="max 360px wide · 246px with a picture, 46px without · 1px hairline, 10px radius"
                label="States"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 720 }}>
                    {CARDS.map((card) => (
                        <div
                            key={card.label}
                            style={{ display: "flex", flexDirection: "column", gap: 6 }}
                        >
                            <small>{card.label}</small>
                            <ConversationArtifactCard
                                glyph={card.glyph}
                                onOpen={noop}
                                {...("preview" in card ? { preview: card.preview } : {})}
                                {...("status" in card ? { status: card.status } : {})}
                                title={card.title}
                            />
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
                        glyph={<ArtifactTypeGlyph size={16} type="html" />}
                        status="Deleted"
                        title="Onboarding flow"
                    />
                    <ConversationArtifactCard
                        glyph={<ArtifactTypeGlyph size={16} type="unknown" />}
                        status="Unavailable"
                        title="Untitled artifact"
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
