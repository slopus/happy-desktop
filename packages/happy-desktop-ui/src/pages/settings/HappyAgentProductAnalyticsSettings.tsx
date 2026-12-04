import { Banner } from "../../Banner";
import { DataDisclosure, type DataDisclosureGroup } from "../../DataDisclosure";
import { FormRow } from "../../FormRow";
import { Switch } from "../../Switch";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Where Happy's privacy policy is, as the phones link it. */
const PRIVACY_POLICY_URL = "https://happy.engineering/privacy/";

/** What product analytics sends and, above all, what it never sends. */
const PRODUCT_ANALYTICS_DISCLOSURE: readonly DataDisclosureGroup[] = [
    {
        kind: "shared",
        title: "What we send",
        items: [
            "Actions such as onboarding steps, sign-ins, messages sent (not what they say), tasks created, and screens opened",
            "Errors you saw, as a fixed code such as usage limit or timed out, never the message",
            "The model family (such as Claude Opus or GPT), the kind of provider, and the effort level, never the exact model",
            "App, Happy Agent, and operating system versions, and the device type",
            "A random ID for this install. It stays the same whichever account you use, so PostHog can see which accounts are used on the same device",
            "An ID for the account you're using. Happy Cloud: a hash of your server's ID and your user ID, which Happy can match to your Happy Cloud account. Your own computer: a hash of its Happy Agent's ID. A self-hosted team server: no account or server ID",
        ],
    },
    {
        kind: "withheld",
        title: "What we never send",
        items: [
            "Your messages, prompts, code, or anything an agent writes",
            "File names or paths",
            "Your name or email address",
            "Project, repository, workspace, bot, server, or account names",
            "Error messages, logs, or anything else a failure says about your machine",
            "Screen recordings, clicks, keystrokes, or page addresses",
        ],
    },
];

export interface HappyAgentProductAnalyticsSettingsProps {
    readonly enabled: boolean;
    /** The host refused to keep the last choice, so the next launch may not know it. */
    readonly saveFailed?: boolean;
    readonly onChange: (enabled: boolean) => void;
}

/**
 * The switch for product analytics, with what it sends beside what
 * it never sends, so the choice is made knowing both.
 */
export function HappyAgentProductAnalyticsSettings(props: HappyAgentProductAnalyticsSettingsProps) {
    return (
        <HappyAgentSettingsSection rows="cards" title="Privacy">
            <HappyAgentSettingsGroup>
                <FormRow
                    control={
                        <Switch
                            aria-label="Share product analytics"
                            checked={props.enabled}
                            id="happy-agent-settings-product-analytics"
                            onChange={props.onChange}
                            size="small"
                        />
                    }
                    description="Happy sends product analytics to PostHog so we can see which features people use, where onboarding loses people, and where the app breaks. PostHog receives your IP address with each event; we turn off its location lookup and don't use your IP for location. Turning this off stops sending at once and deletes the install ID."
                    htmlFor="happy-agent-settings-product-analytics"
                    label="Share product analytics"
                />
                <DataDisclosure
                    data-testid="happy-agent-settings-product-analytics-disclosure"
                    groups={PRODUCT_ANALYTICS_DISCLOSURE}
                />
                <p className="happy-product-analytics-policy">
                    <a
                        className="happy-product-analytics-policy__link"
                        href={PRIVACY_POLICY_URL}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        Privacy policy
                    </a>
                </p>
            </HappyAgentSettingsGroup>
            {props.saveFailed ? (
                <Banner tone="danger" title="Choice not saved">
                    {props.enabled
                        ? "Analytics is on in this window, but Happy could not save that, so it may be off after a restart."
                        : "Analytics is off in this window, but Happy could not save that, so it may be back on after a restart. Try switching it again."}
                </Banner>
            ) : null}
        </HappyAgentSettingsSection>
    );
}
