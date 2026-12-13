import type {
    DesktopMobilePairingOptions,
    DesktopMobileSetupStep,
} from "../../src/DesktopMobileSetup";
import {
    MobileDirectConnectionSection,
    mobileDirectPairingEngaged,
    type MobileDirectConnectorState,
    type MobileDirectRemoval,
} from "../../src/MobileDirectConnection";
import {
    MobilePairingOptions,
    type MobilePairingOptionsLayout,
    type MobilePairingOptionsProps,
} from "../../src/MobilePairingOptions";
import { HappyAgentMobileLinkDialog } from "../../src/pages/settings/HappyAgentMobileLinkDialog";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { direct, now } from "./mobilePairingFixtures";

const noop = () => undefined;

export type PairingVariant = Pick<MobilePairingOptionsProps, "direct"> &
    Partial<MobilePairingOptionsProps>;

/** The direct pairing code at the fixed fixture time, every action a no-op. */
export function pairingOptionsSpecimen(
    layout: MobilePairingOptionsLayout,
    variant: PairingVariant,
    closable = true,
) {
    return (
        <MobilePairingOptions
            layout={layout}
            now={now}
            {...(closable ? { onClose: noop } : {})}
            onDirectConfirm={noop}
            onDirectReject={noop}
            onDirectStart={noop}
            {...variant}
        />
    );
}

/** What a setup page receives for `variant`: the direct code by default. */
export function setupPairingOptions(
    variant: PairingVariant = { direct: direct.waiting },
): DesktopMobilePairingOptions {
    return desktopPairingOptions("setup", variant);
}

/** What MobileLinkCodes receives for `variant`, in Settings and in desktop setup. */
export function linkPairingOptions(
    variant: PairingVariant = { direct: direct.waiting },
): DesktopMobilePairingOptions {
    // MobileLinkCodes draws the step's words; the code takes no close of its own.
    return desktopPairingOptions("dialog", variant, false);
}

function desktopPairingOptions(
    layout: MobilePairingOptionsLayout,
    variant: PairingVariant,
    closable = true,
): DesktopMobilePairingOptions {
    return {
        view: pairingOptionsSpecimen(layout, variant, closable),
        verifying: mobileDirectPairingEngaged(variant.direct),
        ...(variant.directPhoneConfirmsAlone ? { phoneConfirmsAlone: true } : {}),
        completed:
            variant.direct.kind === "ready" &&
            variant.direct.connector.pairing?.status === "completed",
    };
}

/** Settings › Mobile Access with the link dialog open, at `step`. */
export function mobileLinkSpecimen(props: {
    readonly categories: readonly HappyAgentSettingsCategory[];
    readonly step: DesktopMobileSetupStep;
    readonly pairing?: PairingVariant;
}) {
    return (
        <HappyAgentSettingsShell
            activeCategoryId="mobile-access"
            categories={props.categories}
            onCategorySelect={noop}
            onClose={noop}
            title="Mobile Access"
        >
            <HappyAgentMobileLinkDialog
                onClose={noop}
                onContinue={noop}
                pairingOptions={linkPairingOptions(props.pairing)}
                step={props.step}
            />
        </HappyAgentSettingsShell>
    );
}

/** The Settings direct section for `connector`. */
export function directSectionSpecimen(
    connector: MobileDirectConnectorState = direct.closed,
    extra: { readonly removal?: MobileDirectRemoval; readonly unavailable?: string } = {},
) {
    return (
        <MobileDirectConnectionSection
            connector={connector}
            now={now}
            onDeviceRemoveCancel={noop}
            onDeviceRemoveConfirm={noop}
            onDeviceRemoveRequest={noop}
            {...(extra.removal ? { removal: extra.removal } : {})}
            {...(extra.unavailable ? { unavailable: extra.unavailable } : {})}
        />
    );
}
