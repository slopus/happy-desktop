import type { PreviewInput } from "../core/previewInput";
import { IosScreen, type IosScreenName } from "./ios/IosScreens";

/**
 * One phone screen alone at its device's size, for `compare`: set by the CLI
 * as `window.__HAPPY_THEME_PREVIEW_SCREEN__` before the page loads.
 */
export type ScreenRequest = { readonly platform: "ios"; readonly screen: IosScreenName };

export function ScreenOnly(props: { input: PreviewInput; request: ScreenRequest }) {
    return (
        <div data-preview-screen="">
            <IosScreen
                map={props.input.maps.ios}
                screen={props.request.screen}
                theme={props.input.panels.ios.theme}
            />
        </div>
    );
}
