import type { ReactNode } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { QRCode } from "./QRCode";

/** One address for every phone: it sends each one on to its own store. */
const DOWNLOAD_URL = "https://link.happy.engineering/download";
/** The same address as someone types it, without the scheme. */
const DOWNLOAD_LINK_TEXT = "link.happy.engineering/download";

export interface MobileLegacyGetAppProps {
    /** What the person said: they have the app, they don't, or nothing yet. */
    readonly hasApp?: boolean;
    onHasAppChange(hasApp: boolean): void;
}

/**
 * The legacy flow's first step: whether the phone has Happy yet. Saying it
 * doesn't shows the download code for the phone's camera, in room held from
 * the start, so nothing moves when it appears.
 */
export function MobileLegacyGetApp(props: MobileLegacyGetAppProps) {
    return (
        <Box className="happy-mobile-legacy-get-app" data-happy-desktop-ui="mobile-legacy-get-app">
            <div
                aria-label="Do you have the Happy mobile app?"
                className="happy-mobile-legacy-get-app__choices"
                role="radiogroup"
            >
                <Button
                    aria-checked={props.hasApp === true}
                    onClick={() => props.onHasAppChange(true)}
                    role="radio"
                    size="large"
                    variant={props.hasApp === true ? "primary" : "secondary"}
                    width={320}
                >
                    I downloaded Happy mobile already
                </Button>
                <Button
                    aria-checked={props.hasApp === false}
                    onClick={() => props.onHasAppChange(false)}
                    role="radio"
                    size="large"
                    variant={props.hasApp === false ? "primary" : "secondary"}
                    width={320}
                >
                    I don’t have the mobile app
                </Button>
            </div>
            <Box className="happy-mobile-legacy-get-app__download">
                {props.hasApp === false ? (
                    <>
                        <QRCode
                            data={DOWNLOAD_URL}
                            data-testid="happy-mobile-store-qr"
                            label="QR code to download Happy mobile app"
                            size={224}
                        />
                        <p className="happy-mobile-legacy-get-app__detail">
                            Scan with your phone’s camera, or open{" "}
                            <span className="happy-mobile-legacy-get-app__raw-url">
                                {DOWNLOAD_LINK_TEXT}
                            </span>
                        </p>
                    </>
                ) : null}
            </Box>
        </Box>
    );
}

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
    return (
        <Box
            className="happy-mobile-link-codes"
            data-happy-desktop-ui="mobile-legacy-link-codes"
            data-variant="legacy"
        >
            {props.result ?? (
                <section
                    aria-label={scanned ? "Check they match" : "Scan with the Happy app"}
                    className="happy-mobile-link-codes__step"
                >
                    <Box
                        className="happy-mobile-link-codes__step-heading"
                        data-scanned={scanned ? "" : undefined}
                    >
                        <h3 className="happy-mobile-link-codes__step-title">
                            {scanned ? (
                                "Check they match"
                            ) : (
                                <>
                                    Scan with the{" "}
                                    <span className="happy-mobile-legacy-link__app">Happy app</span>
                                </>
                            )}
                        </h3>
                    </Box>
                    <Box className="happy-mobile-link-codes__step-body">{props.pairing}</Box>
                </section>
            )}
        </Box>
    );
}
