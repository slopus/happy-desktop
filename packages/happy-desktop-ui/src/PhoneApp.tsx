import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { QRCode } from "./QRCode";

/** Where a phone gets Happy: the page sends each device to its own store. */
export const HAPPY_MOBILE_DOWNLOAD_URL = "https://link.happy.engineering/download";

/** What the reader said about their phone: Happy is on it, or it needs getting. */
export type PhoneAppChoice = "installed" | "download";

/** The download code's edge, the stores' codes' own. */
const DOWNLOAD_CODE_SIZE = 176;

/**
 * Happy's app icon as the stores show it, or its starry backdrop under
 * another glyph, so both choices read as the same kind of thing.
 */
function PhoneAppTile(props: { readonly glyph: "app" | "download" }) {
    return (
        <span aria-hidden className="happy-phone-app__tile" data-glyph={props.glyph}>
            {props.glyph === "download" ? <span className="happy-phone-app__tile-glyph" /> : null}
        </span>
    );
}

/**
 * The two answers, side by side and of one weight: Happy is already on the
 * phone, or it needs downloading. Neither is preferred, so neither is primary.
 */
export function PhoneAppChoices(props: { onChoose(choice: PhoneAppChoice): void }) {
    const words = t().onboarding.phoneApp;
    return (
        <div
            aria-label={words.question}
            className="happy-phone-app__choices"
            data-happy-desktop-ui="phone-app-choices"
            role="group"
        >
            <button
                className="happy-phone-app__choice"
                data-testid="phone-app-installed"
                onClick={() => props.onChoose("installed")}
                type="button"
            >
                <PhoneAppTile glyph="app" />
                <span className="happy-phone-app__choice-label">{words.installed}</span>
            </button>
            <button
                className="happy-phone-app__choice"
                data-testid="phone-app-download"
                onClick={() => props.onChoose("download")}
                type="button"
            >
                <PhoneAppTile glyph="download" />
                <span className="happy-phone-app__choice-label">{words.download}</span>
            </button>
        </div>
    );
}

/** Bold words inside a step, such as Happy Cloud or the reader's email. */
export function PhoneAppStrong(props: { readonly children: ReactNode }) {
    return <strong className="happy-phone-app__strong">{props.children}</strong>;
}

/** The first thing to do on the phone, the same wherever the download code shows. */
export function phoneAppFirstStep(): string {
    return t().onboarding.phoneApp.firstStep;
}

/**
 * The download code with what to do once Happy is installed: steps beside
 * it, one row on every window size, or one line under it.
 */
export function PhoneAppDownload(
    props: { readonly steps: readonly ReactNode[] } | { readonly note: string },
) {
    return (
        <div
            className="happy-phone-app"
            data-happy-desktop-ui="phone-app-download"
            data-layout={"note" in props ? "note" : "steps"}
        >
            <QRCode
                data={HAPPY_MOBILE_DOWNLOAD_URL}
                data-testid="phone-app-download-code"
                label={t().onboarding.phoneApp.downloadLabel}
                mark="happy"
                size={DOWNLOAD_CODE_SIZE}
            />
            {"note" in props ? (
                <p className="happy-phone-app__note">{props.note}</p>
            ) : (
                <ol className="happy-phone-app__steps">
                    {props.steps.map((step, index) => (
                        // The steps are a fixed sentence list; they never reorder.
                        <li key={index}>{step}</li>
                    ))}
                </ol>
            )}
        </div>
    );
}
