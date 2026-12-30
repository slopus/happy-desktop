import type { DocumentEditorUser } from "happy-desktop-ui";

/** The tones a person's caret can wear in a shared document. */
const PERSON_TONES = ["violet", "ember", "mint", "ocean", "rose", "amber"] as const;

/** Fixed by who they are, so it is the same in every document and every window. */
export function documentPersonTone(userId: string | null): DocumentEditorUser["tone"] {
    let hash = 0;
    for (const character of userId ?? "") hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return PERSON_TONES[hash % PERSON_TONES.length]!;
}
