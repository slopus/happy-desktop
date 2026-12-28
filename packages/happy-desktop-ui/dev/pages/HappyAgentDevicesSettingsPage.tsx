import {
    HappyAgentDevicesSettings,
    type HappyAgentDeviceRow,
} from "../../src/pages/settings/HappyAgentDevicesSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

export const componentNumber = "C-402";
const noop = () => undefined;

const CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    ...HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES.slice(0, 3),
    { icon: "laptop", id: "devices", label: "Devices", tone: "indigo" },
    ...HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES.slice(3),
];

const DEVICES: readonly HappyAgentDeviceRow[] = [
    {
        id: "install:mac",
        name: "Steve's MacBook Pro",
        kind: "desktop",
        detail: "MacBook Pro · macOS 15.2 · Happy 2026.12.3 · acme, labs",
        lastUsed: "Active now",
        current: true,
    },
    {
        id: "install:iphone",
        name: "iPhone 17 Pro",
        kind: "phone",
        detail: "iOS 26.2 · Happy 2026.12.5 · acme",
        lastUsed: "Active now",
        current: false,
    },
    {
        id: "install:ipad",
        name: "iPad Air",
        kind: "tablet",
        detail: "iPadOS 26.1 · Happy 2026.12.1 · acme",
        lastUsed: "3 h ago",
        current: false,
    },
    {
        id: "install:web",
        name: "Chrome",
        kind: "web",
        detail: "macOS · Account",
        lastUsed: "Yesterday",
        current: false,
    },
    {
        id: "session:old",
        name: "Unknown device",
        detail: "acme",
        lastUsed: "Dec 2",
        current: false,
    },
];

const STATES: readonly {
    readonly key: string;
    readonly label: string;
    readonly props: Parameters<typeof HappyAgentDevicesSettings>[0];
}[] = [
    { key: "list", label: "Devices", props: { devices: DEVICES, loading: false } },
    { key: "loading", label: "Loading", props: { devices: [], loading: true } },
    {
        key: "error",
        label: "Refused",
        props: {
            devices: DEVICES.slice(0, 2),
            error: "This server can't list your devices yet.",
            loading: false,
        },
    },
    { key: "empty", label: "Empty", props: { devices: [], loading: false } },
    {
        key: "phone",
        label: "Connect a phone",
        props: {
            devices: DEVICES,
            loading: false,
            phoneConnect: { detail: "This signs your phone in to Acme.", onConnect: noop },
        },
    },
];

export function HappyAgentDevicesSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    const specimens = modes.flatMap((mode) => STATES.map((state) => ({ mode, state })));
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Devices on Happy Cloud: every device signed in to the account and when it last used it, read-only."
            title="Devices settings"
        >
            {specimens.map(({ mode, state }, index) => (
                <FullScreenSpecimen
                    detail={`${mode} · 1100 × 760`}
                    key={`${mode}-${state.key}`}
                    label={`${state.label} · ${mode}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${mode}-devices-${state.key}-1100x760`}
                    window={{ width: 1100, height: 760 }}
                >
                    <ThemeScope mode={mode}>
                        <HappyAgentSettingsShell
                            activeCategoryId="devices"
                            categories={CATEGORIES}
                            description="Every device signed in to your Happy account"
                            onCategorySelect={noop}
                            onClose={noop}
                            title="Devices"
                        >
                            <HappyAgentDevicesSettings {...state.props} />
                        </HappyAgentSettingsShell>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
