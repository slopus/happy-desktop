import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Box } from "./Box";
import { messageParts } from "./messageParts";

export interface MobileLegacyLinkCodesProps {
    /**
     * The legacy pairing code and its states, drawn by its owner:
     * MobilePairingOptions in its `dialog` layout, over a code the Happy
     * Agent gave as `happy://direct?…`, which only Happy's own scanner reads.
     */
    readonly pairing: ReactNode;
    /** A phone has scanned the code: the title asks to check the emoji. */
    readonly scanned?: boolean;
    /** Once linked, what takes the code's place, centred in the same room. */
    readonly result?: ReactNode;
}

/**
 * The legacy flow's second step: the pairing code, under one line saying it
 * is for the Happy app and not the camera. It is drawn in MobileLinkCodes'
 * own room, so every state of the code takes the same place there.
 */
export function MobileLegacyLinkCodes(props: MobileLegacyLinkCodesProps) {
    const scanned = props.scanned === true;
    const words = t().onboarding.mobileLinkCodes;
    return (
        <Box
            className="happy-mobile-link-codes"
            data-happy-desktop-ui="mobile-legacy-link-codes"
            data-variant="legacy"
        >
            {props.result ?? (
                <section
                    aria-label={scanned ? words.checkMatch : words.scanWithAppLabel}
                    className="happy-mobile-link-codes__step"
                >
                    <Box
                        className="happy-mobile-link-codes__step-heading"
                        data-scanned={scanned ? "" : undefined}
                    >
                        <h3 className="happy-mobile-link-codes__step-title">
                            {scanned
                                ? words.checkMatch
                                : messageParts(words.scanWithApp, {
                                      app: (
                                          <strong className="happy-mobile-link-codes__emphasis">
                                              {words.happyApp}
                                          </strong>
                                      ),
                                  })}
                        </h3>
                    </Box>
                    <Box className="happy-mobile-link-codes__step-body">{props.pairing}</Box>
                </section>
            )}
        </Box>
    );
}
