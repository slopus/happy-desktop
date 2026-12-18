import type { PreviewInput } from "../core/previewInput";
import { AndroidScreenView, type AndroidScreen } from "./android/AndroidScreens";
import "./android/android.css";

/** What `compare` asks the page for: one platform's screen, alone at the reference's size. */
export type CompareTarget = { readonly platform: string; readonly screen: string };

export function CompareScreen(props: { input: PreviewInput; target: CompareTarget }) {
    if (props.target.platform === "android") {
        const panel = props.input.panels.android;
        return (
            <AndroidScreenView
                choice={panel.choice}
                map={props.input.maps.android}
                screen={props.target.screen as AndroidScreen}
                theme={panel.theme}
            />
        );
    }
    throw new Error(`compare: no screens for ${props.target.platform}`);
}
