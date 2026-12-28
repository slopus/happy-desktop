import { formatDate, t } from "happy-desktop-i18n";
import type {
    HappyAgentClockStore,
    HappyAgentPhonePairingStore,
    HappyCloudDevice,
    HappyCloudDevicesSnapshot,
} from "happy-desktop-state";
import {
    CloudOnboardingPhoneHandoff,
    HappyAgentDevicesSettings,
    type HappyAgentDeviceRow,
} from "happy-desktop-ui";
import { useAppCloudPhoneSignIn } from "../components/appCloudPhoneSignIn";

/** Settings › Devices on Happy Cloud, composed from its store's snapshot. */
export function AppDevicesSettings(props: {
    readonly snapshot: HappyCloudDevicesSnapshot;
    /** Signs a phone in to this server, where the desktop shell can. */
    readonly phonePairing?: HappyAgentPhonePairingStore;
    readonly clock?: HappyAgentClockStore;
    readonly serverLabel?: string;
    readonly onDevicesChanged: () => void;
}) {
    const pairing = props.phonePairing;
    const { phone, shown } = useAppCloudPhoneSignIn(pairing, props.clock);
    const words = t().onboarding;
    const { snapshot } = props;
    // Told against the read itself, so rendering stays pure; it is read again every half minute.
    const now = snapshot.readAt ?? 0;
    return (
        <>
            <HappyAgentDevicesSettings
                {...(snapshot.error ? { error: snapshot.error.message } : {})}
                devices={snapshot.devices.map((device) => deviceRow(device, now))}
                loading={snapshot.loading}
                {...(pairing
                    ? {
                          phoneConnect: {
                              detail: words.cloudOnboarding.phoneLinkCopy({
                                  server: props.serverLabel ?? words.cloudOnboarding.yourServer,
                              }),
                              onConnect: pairing.pairingEnsure,
                          },
                      }
                    : {})}
            />
            {pairing ? <span hidden ref={shown} /> : null}
            {/* Open for as long as there is a code or how it ended; without either, how to sign in there. */}
            {pairing && phone?.kind !== "offered" ? (
                <CloudOnboardingPhoneHandoff
                    appStoreUrl={null}
                    copy={{ title: words.desktopMobile.linkPhoneTitle }}
                    onClose={() => {
                        pairing.pairingStop();
                        props.onDevicesChanged();
                    }}
                    playStoreUrl={null}
                    purpose="app"
                    {...(phone ? { phone } : {})}
                    {...(props.serverLabel ? { serverLabel: props.serverLabel } : {})}
                />
            ) : null}
        </>
    );
}

const PLATFORM_NAMES: Readonly<Record<string, string>> = {
    macos: "macOS",
    windows: "Windows",
    linux: "Linux",
    ios: "iOS",
    android: "Android",
};

function kindName(kind: NonNullable<HappyCloudDevice["kind"]>): string {
    const words = t().app.devices;
    const names: Readonly<Record<NonNullable<HappyCloudDevice["kind"]>, string>> = {
        phone: words.phone,
        tablet: words.tablet,
        desktop: words.computer,
        web: words.browser,
    };
    return names[kind];
}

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
        device.appVersion
            ? t().app.devices.happyVersion({ version: device.appVersion })
            : undefined,
        servers || (device.account ? t().app.devices.account : undefined),
    ]
        .filter(Boolean)
        .join(" · ");
    return {
        id: device.id,
        name:
            device.name ??
            device.model ??
            (device.kind ? kindName(device.kind) : t().app.devices.unknown),
        ...(device.kind ? { kind: device.kind } : {}),
        ...(detail ? { detail } : {}),
        lastUsed: lastUsedText(device.lastUsedAt, now),
        current: device.current,
    };
}

function lastUsedText(at: number, now: number): string {
    const ago = now - at;
    const words = t().app.time;
    if (ago < ACTIVE_MS) return t().app.devices.activeNow;
    const minutes = Math.round(ago / 60_000);
    if (minutes < 60) return words.minutesAgo({ count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return words.hoursAgo({ count: hours });
    const days = Math.round(hours / 24);
    if (days < 7) return days === 1 ? t().common.word.yesterday : words.daysAgo({ count: days });
    return formatDate(at, { month: "short", day: "numeric" });
}
