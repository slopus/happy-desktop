import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Box } from "./Box";
import { messageParts } from "./messageParts";

export interface MobileLinkCodesProps {
    /**
     * The one code and its states, drawn by its owner: the direct pairing
     * code is MobilePairingOptions in its `dialog` layout. Whatever link the
     * code carries is the owner's; this only gives it its room.
     */
    readonly code: ReactNode;
    /** What to scan the code with. */
    readonly title?: string;
    /** One line, at most two, under the title; none by default. */
    readonly detail?: string;
    /**
     * What to do on the phone, numbered, in the title's place until a phone
     * scans: three lines at most. Its room is kept whatever the title says.
     */
    readonly steps?: readonly ReactNode[];
    /**
     * A phone has scanned the code: the title asks to check the emoji, in
     * the same room, so the step that replaces the code stays where it was.
     */
    readonly scanned?: boolean;
    /** Once linked, what takes the code's place, centred in the same room. */
    readonly result?: ReactNode;
}

/**
 * Linking a phone with one code, flat on whatever surface holds it: what to
 * scan it with, then the code, with how far it got in the code's own place.
 * Settings shows it
 * in a dialog and first-run setup on its backdrop. Every box has a fixed size,
 * so nothing moves while the code is made, scanned, verified or finished.
 */
export function MobileLinkCodes(props: MobileLinkCodesProps) {
    const scanned = props.scanned === true;
    const words = t().onboarding.mobileLinkCodes;
    const title = scanned ? words.checkMatch : (props.title ?? words.scanWithCameraLabel);
    return (
        <Box
            className="happy-mobile-link-codes"
            data-detail={props.detail === undefined ? undefined : ""}
            data-steps={props.steps === undefined ? undefined : ""}
            data-happy-desktop-ui="mobile-link-codes"
        >
            {props.result ?? (
                <section aria-label={title} className="happy-mobile-link-codes__step">
                    <Box
                        className="happy-mobile-link-codes__step-heading"
                        data-scanned={scanned ? "" : undefined}
                    >
                        {props.steps && !scanned ? (
                            <ol className="happy-mobile-link-codes__steps">
                                {props.steps.map((step, index) => (
                                    // A fixed sentence list; it never reorders.
                                    <li key={index}>{step}</li>
                                ))}
                            </ol>
                        ) : (
                            <h3 className="happy-mobile-link-codes__step-title">
                                {title === words.scanWithCameraLabel
                                    ? messageParts(words.scanWithCamera, {
                                          camera: (
                                              <strong className="happy-mobile-link-codes__emphasis">
                                                  {words.phoneCamera}
                                              </strong>
                                          ),
                                      })
                                    : title}
                            </h3>
                        )}
                        {props.detail === undefined ? null : (
                            <p className="happy-mobile-link-codes__detail">{props.detail}</p>
                        )}
                    </Box>
                    <Box className="happy-mobile-link-codes__step-body">{props.code}</Box>
                </section>
            )}
        </Box>
    );
}
