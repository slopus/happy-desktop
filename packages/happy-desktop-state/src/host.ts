/*
 * The values the Electron host (main process) takes from this package. Each
 * module here imports nothing from `happy-desktop-client`, so the host bundle
 * carries no client code; the host imports only types from the package root.
 */
export {
    CHAT_PANEL_ENABLED_DEFAULT,
    CHAT_PANEL_HOTKEY_DEFAULT,
} from "./chatPanel/chatPanelStore.js";
export { hotkeyAccelerator } from "./chatPanel/hotkey.js";
export { customThemeEmpty } from "./appearance/customTheme.js";
export { ProjectRegistrationError } from "./happyAgentConnection/projectRegistrationError.js";
export { happyCloudDeviceSignInEmoji } from "./happyCloudFlow/happyCloudDeviceSignIn.js";
export {
    happyCloudInviteLinkFormat,
    happyCloudInviteLinkParse,
    happyCloudInviteTokenValid,
} from "./happyLinks/happyCloudInviteLink.js";
export { HAPPY_SHARE_LINK_ORIGIN } from "./happyLinks/happyShareLink.js";
