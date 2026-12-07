import type { ReactNode } from "react";
import { Box } from "./Box";
import { QRCode } from "./QRCode";

/** One address for every phone: it sends each one on to its own store. */
const DOWNLOAD_URL = "https://link.happy.engineering/download";
/** The same address as someone types it, without the scheme. */
const DOWNLOAD_LINK_TEXT = "link.happy.engineering/download";

export interface MobileLinkCodesProps {
    /** The direct pairing code: MobilePairingOptions in its `dialog` layout. */
    readonly pairing: ReactNode;
    /** Once linked, what takes both columns' place, centred in the same room. */
    readonly result?: ReactNode;
}

/**
 * Linking a phone, as two numbered steps side by side, flat on whatever
 * surface holds them: on the left the store code for the phone's camera, on
 * the right the pairing code for the Happy app, with how far pairing got in
 * the code's own place. Settings shows it in a dialog and first-run setup on
 * its backdrop. Every box has a fixed size, so nothing moves while the code is
 * made, scanned, verified or finished.
 */
export function MobileLinkCodes(props: MobileLinkCodesProps) {
    return (
        <Box className="happy-mobile-link-codes" data-happy-desktop-ui="mobile-link-codes">
            {props.result ?? (
                <>
                    <MobileLinkStep
                        number={1}
                        title="Scan with your phone’s camera to download the app"
                    >
                        <QRCode
                            data={DOWNLOAD_URL}
                            data-testid="happy-mobile-store-qr"
                            label="QR code to download Happy mobile app"
                            size={224}
                        />
                        <p className="happy-mobile-link-codes__detail">
                            or open{" "}
                            <span className="happy-mobile-link-codes__raw-url">
                                {DOWNLOAD_LINK_TEXT}
                            </span>
                        </p>
                    </MobileLinkStep>
                    <MobileLinkStep number={2} title="Scan with the Happy app to pair">
                        {props.pairing}
                    </MobileLinkStep>
                </>
            )}
        </Box>
    );
}

/** One numbered column: what to scan it with, as a list item, then the code in a fixed room. */
function MobileLinkStep(props: {
    readonly number: number;
    readonly title: string;
    readonly children: ReactNode;
}) {
    return (
        <section aria-label={props.title} className="happy-mobile-link-codes__step">
            <h3 className="happy-mobile-link-codes__step-title">
                <span className="happy-mobile-link-codes__step-number">{props.number}.</span>
                <span>{props.title}</span>
            </h3>
            <Box className="happy-mobile-link-codes__step-body">{props.children}</Box>
        </section>
    );
}
