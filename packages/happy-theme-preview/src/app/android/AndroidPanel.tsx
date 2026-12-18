import type { PanelInput } from "../../core/previewInput";
import type { ThemeMap } from "../../core/themeMap";
import { ANDROID_SCREENS, AndroidScreenView } from "./AndroidScreens";
import "./android.css";

/** The Android panel: the app's three screens at the reference device's size, in phones drawn at 70%. */
export function AndroidPanel(props: { input: PanelInput; map: ThemeMap }) {
    return (
        <div className="android-set" data-panel="android">
            {ANDROID_SCREENS.map((screen) => (
                <div className="android-device" key={screen}>
                    <div className="android-device__screen">
                        <AndroidScreenView
                            choice={props.input.choice}
                            map={props.map}
                            screen={screen}
                            theme={props.input.theme}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
}
