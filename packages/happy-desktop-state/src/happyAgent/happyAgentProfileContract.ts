import type {
    HappyAgentClient,
    Profile,
    ProfileResponse,
    ProfileUpdateRequest,
    RequestOptions,
} from "@slopus/happy-agent-client";

/*
 * The profile routes as the server now states them, ahead of the published
 * client naming the new fields. Each one is optional here because an older
 * server omits it; each leaves this file when the client that names it is
 * adopted.
 */

/** A profile as every route answers it, with whether it was ever saved. */
export type HappyAgentProfileWire = Profile & {
    /** False until the person's first save. An older server omits it. */
    readonly saved?: boolean;
};

/** The photo a server offers from the person's sign-in; its bytes are at `/v0/profile/suggested-photo`. */
export interface HappyAgentProfileSuggestedPhoto {
    readonly thumbhash: string;
}

/** `GET /v0/profile` alone carries the suggested photo. */
export type HappyAgentProfileReadResponse = Omit<ProfileResponse, "profile"> & {
    readonly profile: HappyAgentProfileWire;
    /** Absent on an older server, which offers none. */
    readonly suggestedPhoto?: HappyAgentProfileSuggestedPhoto | null;
};

/** `GET /v0/profile`, with the fields the published client does not name yet. */
export function happyAgentProfileRead(
    client: HappyAgentClient,
    options?: RequestOptions,
): Promise<HappyAgentProfileReadResponse> {
    return client.getProfile(options);
}

/** `PATCH /v0/profile`, which may also make the suggested photo the stored one. */
export type HappyAgentProfileUpdateWire = ProfileUpdateRequest & {
    /** Refused with `409` when no photo is suggested. */
    readonly useSuggestedPhoto?: true;
};

/** Whether the profile was ever saved; an older server says so only by never having updated it. */
export function happyAgentProfileWireSaved(profile: HappyAgentProfileWire): boolean {
    return profile.saved ?? profile.updatedAt !== 0;
}
