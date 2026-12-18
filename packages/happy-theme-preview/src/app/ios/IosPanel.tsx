import type { ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";
import { IOS_SCREENS, IosScreen } from "./IosScreens";
import "./ios.css";

/** The iPhone panel: the app's three screens at the device's size, in phones drawn at 70%. */
export function IosPanel(props: { theme: Theme; map: ThemeMap }) {
    return (
        <div className="ios-set" data-panel="ios">
            {IOS_SCREENS.map((screen) => (
                <div className="ios-bezel" key={screen}>
                    <div className="ios-bezel__screen">
                        <IosScreen map={props.map} screen={screen} theme={props.theme} />
                    </div>
                </div>
            ))}
        </div>
    );
}
