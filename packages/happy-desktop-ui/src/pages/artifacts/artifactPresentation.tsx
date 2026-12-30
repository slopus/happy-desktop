import type {
    HappyAgentArtifactAuthor,
    HappyAgentArtifactSource,
    HappyAgentArtifactSourceKind,
    HappyAgentArtifactType,
} from "happy-desktop-state";
import { formatNumber, t } from "happy-desktop-i18n";
import type { AvatarProps } from "../../Avatar";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";

/**
 * How the artifact surfaces put places, people, and moments into words. The
 * owner knows what this Happy Agent's bots, tasks, projects, conversations,
 * and people are called and how the window writes a time, so it supplies all
 * three; the surfaces only decide where each one goes.
 */
export interface HappyAgentArtifactLabels {
    /** Where an artifact or one of its versions was made; nothing where that is not told. */
    readonly source: (source: HappyAgentArtifactSource | null) => string | undefined;
    /** Who made a change. */
    readonly author: (author: HappyAgentArtifactAuthor) => string;
    /** How that author is pictured: their photo, their bot's, or their placeholder. */
    readonly face: (author: HappyAgentArtifactAuthor) => HappyAgentArtifactFace;
    /** When something happened, as the window writes a moment. */
    readonly time: (at: number) => string;
}

/** What an author's avatar is drawn from. */
export type HappyAgentArtifactFace = Pick<
    AvatarProps,
    "grayscale" | "imageTile" | "imageUrl" | "initials" | "placeholderSeed" | "type"
>;

/** One place the catalog can be narrowed to: every place of a kind, or one of them. */
export interface HappyAgentArtifactSourceChoice {
    readonly kind: HappyAgentArtifactSourceKind;
    readonly id?: string;
    readonly label: string;
}

/**
 * The glyph an artifact wears for its type, so a list is read by shape before
 * it is read by title. A type this build does not know wears the house
 * package, which is what it is: something packaged by someone else.
 */
export function ArtifactTypeGlyph(props: { type: HappyAgentArtifactType; size: 16 | 18 | 20 }) {
    switch (props.type) {
        case "markdown":
            return <Icon name="doc" size={props.size} />;
        case "html":
            return <Icon name="globe" size={props.size} />;
        case "image":
            return <Icon name="image" size={props.size} />;
        case "image_series":
            return <Ionicon name="images-outline" size={props.size} />;
        case "video":
            return <Ionicon name="film-outline" size={props.size} />;
        case "model":
            return <Icon name="model" size={props.size} />;
        case "document":
            return <Ionicon name="document-outline" size={props.size} />;
        case "rich_document":
            return <Ionicon name="document-text-outline" size={props.size} />;
        case "todo":
            return <Icon name="tasks" size={props.size} />;
        case "calendar":
            return <Icon name="calendar" size={props.size} />;
        case "gen_ui":
            return <Ionicon name="apps-outline" size={props.size} />;
        case "unknown":
            return <Icon name="package" size={props.size} />;
    }
}

/** A byte count in the unit a person reads it in. */
export function artifactSizeText(bytes: number): string {
    // Spelled out rather than `formatBytes`, whose English units ("kB", "byte")
    // are not the "KB" and "B" this has always read.
    const words = t().content.artifactSize;
    const size = (value: number) =>
        formatNumber(value, { maximumFractionDigits: 1, useGrouping: false });
    if (bytes < 1024) return words.bytes({ size: size(bytes) });
    if (bytes < 1024 * 1024) return words.kilobytes({ size: size(Math.round(bytes / 102.4) / 10) });
    if (bytes < 1024 * 1024 * 1024)
        return words.megabytes({ size: size(Math.round(bytes / (102.4 * 1024)) / 10) });
    return words.gigabytes({ size: size(Math.round(bytes / (102.4 * 1024 * 1024)) / 10) });
}

/** The last segment of a path in an artifact: what the file is called. */
export function artifactFileName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * Who made something and where, said once when the two are the same name — an
 * agent credited by its own conversation's title, or a bot in its own chat.
 * Without a place it is who alone.
 */
export function artifactMadeBy(author: string, place: string | undefined): string {
    return place === undefined || author === place
        ? author
        : t().content.artifacts.madeBy({ author, place });
}
