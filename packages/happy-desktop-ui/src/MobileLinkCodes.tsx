import type { ReactNode } from "react";
import { Box } from "./Box";

export interface MobileLinkCodesProps {
    /**
     * The one code and its states, drawn by its owner: the direct pairing
     * code is MobilePairingOptions in its `dialog` layout. Whatever link the
     * code carries is the owner's; this only gives it its room.
     */
    readonly code: ReactNode;
    /** What to scan the code with. */
    readonly title?: string;
    /** One line, at most two, for a phone that does not have Happy yet. */
    readonly detail?: string;
    /** Once linked, what takes the code's place, centred in the same room. */
    readonly result?: ReactNode;
}

const TITLE = "Scan with your phone’s camera";
const DETAIL =
    "No Happy yet? The code takes you to the App Store or Google Play — then scan it again.";

/**
 * Linking a phone with one code, flat on whatever surface holds it: what to
 * scan it with and a line for a phone without Happy, then the code, with how
 * far it got in the code's own place. The code opens Happy where it is
 * installed and sends any other phone to its store first. Settings shows it
 * in a dialog and first-run setup on its backdrop. Every box has a fixed size,
 * so nothing moves while the code is made, scanned, verified or finished.
 */
export function MobileLinkCodes(props: MobileLinkCodesProps) {
    const title = props.title ?? TITLE;
    return (
        <Box className="happy-mobile-link-codes" data-happy-desktop-ui="mobile-link-codes">
            {props.result ?? (
                <section aria-label={title} className="happy-mobile-link-codes__step">
                    <Box className="happy-mobile-link-codes__step-heading">
                        <h3 className="happy-mobile-link-codes__step-title">{title}</h3>
                        <p className="happy-mobile-link-codes__detail">{props.detail ?? DETAIL}</p>
                    </Box>
                    <Box className="happy-mobile-link-codes__step-body">{props.code}</Box>
                </section>
            )}
        </Box>
    );
}
