import type { HappyCloudDevice, HappyCloudDevicesSnapshot } from "happy-desktop-state";
import { HappyAgentDevicesSettings, type HappyAgentDeviceRow } from "happy-desktop-ui";

/** Settings › Devices on Happy Cloud, composed from its store's snapshot. */
export function AppDevicesSettings(props: { readonly snapshot: HappyCloudDevicesSnapshot }) {
    const { snapshot } = props;
    // Told against the read itself, so rendering stays pure; it is read again every half minute.
    const now = snapshot.readAt ?? 0;
    return (
        <HappyAgentDevicesSettings
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            devices={snapshot.devices.map((device) => deviceRow(device, now))}
            loading={snapshot.loading}
        />
    );
}

const PLATFORM_NAMES: Readonly<Record<string, string>> = {
    macos: "macOS",
    windows: "Windows",
    linux: "Linux",
    ios: "iOS",
    android: "Android",
};

const KIND_NAMES: Readonly<Record<NonNullable<HappyCloudDevice["kind"]>, string>> = {
    phone: "Phone",
    tablet: "Tablet",
    desktop: "Computer",
    web: "Browser",
};

/** The server keeps last use to within 15 minutes, so anything closer is now. */
const ACTIVE_MS = 15 * 60_000;

function deviceRow(device: HappyCloudDevice, now: number): HappyAgentDeviceRow {
    const platform = device.platform
        ? [PLATFORM_NAMES[device.platform] ?? device.platform, device.osVersion]
              .filter(Boolean)
              .join(" ")
        : undefined;
    const servers = device.servers.map((server) => server.name).join(", ");
    const detail = [
        device.name && device.model && device.model !== device.name ? device.model : undefined,
        platform,
        device.appVersion ? `Happy ${device.appVersion}` : undefined,
        servers || (device.account ? "Account" : undefined),
    ]
        .filter(Boolean)
        .join(" · ");
    return {
        id: device.id,
        name:
            device.name ??
            device.model ??
            (device.kind ? KIND_NAMES[device.kind] : "Unknown device"),
        ...(device.kind ? { kind: device.kind } : {}),
        ...(detail ? { detail } : {}),
        lastUsed: lastUsedText(device.lastUsedAt, now),
        current: device.current,
    };
}

function lastUsedText(at: number, now: number): string {
    const ago = now - at;
    if (ago < ACTIVE_MS) return "Active now";
    const minutes = Math.round(ago / 60_000);
    if (minutes < 60) return `${String(minutes)} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${String(hours)} h ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return days === 1 ? "Yesterday" : `${String(days)} days ago`;
    return new Date(at).toLocaleDateString([], { month: "short", day: "numeric" });
}
