import type { PreviewInput } from "../core/previewInput";
import { AndroidScreenView, type AndroidScreen } from "./android/AndroidScreens";
import "./android/android.css";
import { DesktopPanel } from "./DesktopPanel";
import { IosScreen, type IosScreenName } from "./ios/IosScreens";
import "./ios/ios.css";

/**
 * What `compare` and `contrast` ask the page for: one platform's screen, alone
 * at the device's size. Desktop has one screen, its window.
 */
export type CompareTarget = { readonly platform: string; readonly screen: string };

export function CompareScreen(props: { input: PreviewInput; target: CompareTarget }) {
    if (props.target.platform === "desktop")
        return <DesktopPanel theme={props.input.panels.desktop.theme} />;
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
    if (props.target.platform === "ios")
        return (
            <IosScreen
                map={props.input.maps.ios}
                screen={props.target.screen as IosScreenName}
                theme={props.input.panels.ios.theme}
            />
        );
    throw new Error(`compare: no screens for ${props.target.platform}`);
}
