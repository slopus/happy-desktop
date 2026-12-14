import type { ReactNode } from "react";
import type { CloudOnboardingPhoneSignIn } from "../../src/CloudPhoneLink";
import {
    HappyAgentCloudMobileSettings,
    type HappyAgentCloudMobileSettingsProps,
} from "../../src/pages/settings/HappyAgentCloudMobileSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-069";

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access", tone: "green" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
];

const window = { width: 1100, height: 760 } as const;

/** A sample phone code from the backend contract; opaque. */
const LINK = "https://link.happy.page/#1/phone?q2X8yR0pLkV3m9TfWc1nZb7Ha4Ue6sJdGo5iBtNwPxE";
const EMOJI = ["🐶", "🍕", "🚀", "🌵"] as const;
const NOW = 1_765_000_000_000;
const STORES = [
    { label: "App Store", url: "https://apps.apple.com/" },
    { label: "Google Play", url: "https://play.google.com/" },
] as const;

function page(props: Partial<HappyAgentCloudMobileSettingsProps>): ReactNode {
    return (
        <div
            style={{
                display: "flex",
                height: "100%",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            <HappyAgentSettingsShell
                activeCategoryId="mobile-access"
                categories={categories}
                description="Use this server in Happy on your phone"
                onCategorySelect={noop}
                onClose={noop}
                title="Mobile access"
            >
                <HappyAgentCloudMobileSettings
                    onLinkClose={noop}
                    onLinkOpen={noop}
                    serverLabel="Acme"
                    stores={STORES}
                    {...props}
                />
            </HappyAgentSettingsShell>
        </div>
    );
}

const code = (phone: CloudOnboardingPhoneSignIn) => ({ link: { kind: "code" as const, phone } });

const screens: readonly {
    id: string;
    label: string;
    props: Partial<HappyAgentCloudMobileSettingsProps>;
}[] = [
    { id: "row", label: "Mobile access · Show QR code", props: {} },
    {
        id: "code",
        label: "Sign-in code",
        props: code({ kind: "code", link: LINK, expiresAt: NOW + 4 * 60_000 + 12_000, now: NOW }),
    },
    {
        id: "claimed",
        label: "Do the emoji match?",
        props: code({ kind: "claimed", emoji: EMOJI, onMatch: noop, onMismatch: noop }),
    },
    {
        id: "phone-confirms",
        label: "The phone confirms the emoji",
        props: code({ kind: "claimed", confirmation: "phone", emoji: EMOJI, onCancel: noop }),
    },
    {
        id: "approving",
        label: "Emoji match pressed",
        props: code({
            kind: "claimed",
            emoji: EMOJI,
            approving: true,
            onMatch: noop,
            onMismatch: noop,
        }),
    },
    { id: "approved", label: "Waiting for the phone", props: code({ kind: "approved" }) },
    { id: "redeemed", label: "Signed in on the phone", props: code({ kind: "redeemed" }) },
    {
        id: "mismatch",
        label: "Don't match",
        props: code({ kind: "ended", reason: "mismatch", onRetry: noop }),
    },
    {
        id: "expired",
        label: "Code expired",
        props: code({ kind: "ended", reason: "expired", onRetry: noop }),
    },
    {
        id: "manual",
        label: "Happy Cloud can't make a code: by hand",
        props: { link: { kind: "manual", stores: STORES } },
    },
    {
        id: "older-app",
        label: "This app can't make a code: the row says how",
        props: { onLinkOpen: undefined },
    },
];

export function CloudMobileAccessFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings › Mobile access on a Happy Cloud server: Show QR code signs a phone in to the server, apart from setup's phone step, with the same code, four emoji and two equal answers. Closing, leaving Settings or opening another server stops a waiting code."
            title="Cloud mobile access"
        >
            {screens.map((screen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={`${String(window.width)} × ${String(window.height)}`}
                        key={screen.id}
                        label={screen.label}
                        number={number}
                        screen={`${number}-${screen.id}`}
                        window={window}
                    >
                        <ThemeScope mode="light">{page(screen.props)}</ThemeScope>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
