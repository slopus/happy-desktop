import type { WebContents } from "electron";
import { ArtifactActivation } from "./artifactBrowser";

/**
 * Keeps Happy Cloud invite links out of one workspace browser page.
 *
 * An invitation is shown by the app on a screen of its own, and its token is
 * a secret. A page that follows an invite link, opens one in a new window, or
 * is redirected to one must not load it: the token would sit in the page's
 * address, its history, and whatever the tab writes down. The answer is the
 * check the page's navigation and window-open guards make first. It says
 * whether an address is an invite link, which is then never loaded or opened
 * here, and hands the link to the window once per input from the reader, the
 * way a Happy link leaves any other page the app shows. Without that input a
 * page could raise the invitation screen on a timer, so the link goes
 * nowhere.
 *
 * `inviteLinkOf` reads an address as the link the window is handed for it, or
 * nothing for any other address; on a build that shows no invitations it
 * answers nothing for every address and this changes nothing.
 */
export function browserGuestInviteTake(
    guest: WebContents,
    inviteLinkOf: (candidate: string) => string | undefined,
    inviteOpen: (url: string) => void,
): (candidate: string) => boolean {
    const activation = new ArtifactActivation();
    guest.on("input-event", (_event, input) => activation.record(input.type));
    return (candidate) => {
        const invite = inviteLinkOf(candidate);
        if (invite === undefined) return false;
        if (activation.consume()) inviteOpen(invite);
        return true;
    };
}
