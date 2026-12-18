import { createRoot } from "react-dom/client";
import "happy-desktop-ui/styles.css";
import devInput from "virtual:theme-preview-input";
import iosMap from "../../maps/theme-map.ios.json";
import androidMap from "../../maps/theme-map.android.json";
import type { ContrastSummaryView } from "../core/audit";
import { previewBuild, type PreviewInput } from "../core/previewInput";
import { themeMapRead } from "../core/themeMap";
import { App } from "./App";
import { CompareScreen, type CompareTarget } from "./CompareScreen";
import { contrastCollectorInstall } from "./contrastCollect";
import "./preview.css";

declare global {
    interface Window {
        /** Set by `shot` before the page loads. */
        __HAPPY_THEME_PREVIEW__?: PreviewInput;
        /** Set by `shot`: the contrast audit's summary, measured before the picture. */
        __HAPPY_THEME_CONTRAST__?: ContrastSummaryView;
        /** Set by `compare`: one platform's screen alone, at the reference's size. */
        __HAPPY_THEME_COMPARE__?: CompareTarget;
    }
}

const injected = window.__HAPPY_THEME_PREVIEW__ ?? devInput;
const standalone = !injected;
const input = injected ?? standaloneInput();

function standaloneInput(): PreviewInput {
    const build = previewBuild({
        base: "dark",
        maps: {
            ios: themeMapRead(iosMap, "ios", "maps/theme-map.ios.json"),
            android: themeMapRead(androidMap, "android", "maps/theme-map.android.json"),
        },
    });
    if (!build.ok) throw new Error(build.problems.join("\n"));
    return build.input;
}

contrastCollectorInstall();
const compare = window.__HAPPY_THEME_COMPARE__;
createRoot(document.getElementById("root")!).render(
    compare ? (
        <CompareScreen input={input} target={compare} />
    ) : (
        <App contrast={window.__HAPPY_THEME_CONTRAST__} input={input} standalone={standalone} />
    ),
);

// `shot` waits for this: fonts loaded and two frames painted.
void document.fonts.ready.then(() =>
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            document.documentElement.dataset.previewReady = "";
        }),
    ),
);
