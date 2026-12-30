import type { EntityIconTile } from "../../EntityIconImage";
import { formatList, t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { PersonOpenButton, usePersonOpen } from "../../PersonOpen";
import { initialsOf } from "../surfaces/surfacePresentation";

/**
 * Someone the handbook credits: an editor, whoever published a revision, or
 * an agent that wrote for its person.
 */
export interface HappyAgentHandbookPerson {
    readonly id: string;
    readonly name: string;
    /** An agent wears the agent face the rest of the app gives it; a person by default. */
    readonly kind?: "person" | "agent";
    readonly imageUrl?: string;
    /** Says `imageUrl` is an icon in this colour, drawn on its own tinted tile. */
    readonly imageTile?: EntityIconTile;
    /** The placeholder face its ID picks, for one with no picture, as every other place draws it. */
    readonly placeholderSeed?: string;
    /** Draws the face in black and white, as a task wears its owner's once they left it. */
    readonly grayscale?: boolean;
    /** A person's user ID, which opens their profile; absent for an agent. */
    readonly userId?: string;
}

/** Two versions of an item's text to compare, as their Markdown, once both are read. */
export type HappyAgentHandbookComparisonView =
    | { readonly kind: "loading" }
    | { readonly kind: "ready"; readonly before: string; readonly after: string }
    | { readonly kind: "error"; readonly message: string };

/** One metadata field a revision published with a new value, in words. */
export interface HappyAgentHandbookMetadataChangeView {
    readonly label: string;
    readonly from: string;
    readonly to: string;
}

/** The faces drawn before the rest become `+N`. */
const FACES = 3;

/**
 * HandbookFaces — the people behind a change, as a small overlapping row of
 * faces, the first three drawn and the rest counted. Every name is in its
 * label, so a reader who cannot see the faces hears who they are.
 */
export function HandbookFaces(props: {
    readonly people: readonly HappyAgentHandbookPerson[];
    readonly "data-testid"?: string;
}) {
    const open = usePersonOpen();
    if (props.people.length === 0) return null;
    const shown = props.people.slice(0, FACES);
    const rest = props.people.length - shown.length;
    const opens = open !== undefined && shown.some((person) => person.userId);
    return (
        <span
            aria-label={handbookNames(props.people)}
            className="happy-handbook-faces"
            data-happy-desktop-ui="handbook-faces"
            data-testid={props["data-testid"]}
            role={opens ? "group" : "img"}
        >
            {shown.map((person) => {
                const face = (
                    <Avatar
                        aria-hidden
                        className={
                            opens && person.userId ? undefined : "happy-handbook-faces__face"
                        }
                        grayscale={person.grayscale}
                        initials={initialsOf(person.name)}
                        key={person.id}
                        size="xs"
                        type={person.kind === "agent" ? "agent" : "human"}
                        {...(person.imageUrl === undefined ? {} : { imageUrl: person.imageUrl })}
                        {...(person.imageTile === undefined ? {} : { imageTile: person.imageTile })}
                        {...(person.placeholderSeed === undefined
                            ? {}
                            : { placeholderSeed: person.placeholderSeed })}
                    />
                );
                return opens && person.userId ? (
                    <PersonOpenButton
                        className="happy-handbook-faces__face"
                        key={person.id}
                        name={person.name}
                        userId={person.userId}
                    >
                        {face}
                    </PersonOpenButton>
                ) : (
                    face
                );
            })}
            {rest > 0 ? (
                <span aria-hidden className="happy-handbook-faces__more">
                    +{String(rest)}
                </span>
            ) : null}
        </span>
    );
}

/** "Joy for Kirill": an agent's edits, by the agent and the person it wrote for. */
export function handbookActorName(
    author: HappyAgentHandbookPerson,
    forPerson: HappyAgentHandbookPerson | undefined,
): string {
    if (forPerson === undefined) return author.name;
    const words = t().content.handbook;
    return handbookReader(forPerson)
        ? words.actorForYou({ author: author.name })
        : words.actorFor({ author: author.name, person: forPerson.name });
}

/**
 * Whether a credited person is the reader, whom the owner names "You" (or, once
 * it reads that word from the catalog, the window's word for it).
 */
export function handbookReader(person: HappyAgentHandbookPerson): boolean {
    return person.name === "You" || person.name === t().content.handbook.you;
}

/** "Kirill", "Kirill and Steve", "Kirill, Steve, and Ana", as the window's language lists names. */
export function handbookNames(people: readonly HappyAgentHandbookPerson[]): string {
    return formatList(people.map((person) => person.name));
}
