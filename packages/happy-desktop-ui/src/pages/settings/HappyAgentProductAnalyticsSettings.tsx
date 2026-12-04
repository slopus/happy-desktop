import { Banner } from "../../Banner";
import { DataDisclosure, type DataDisclosureGroup } from "../../DataDisclosure";
import { FormRow } from "../../FormRow";
import { Switch } from "../../Switch";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Where Happy's privacy policy is, as the phones link it. */
const PRIVACY_POLICY_URL = "https://happy.engineering/privacy/";

/**
 * What product analytics sends and, above all, what it never sends: the
 * shared privacy text of the analytics catalog, every fact of it kept.
 */
const PRODUCT_ANALYTICS_DISCLOSURE: readonly DataDisclosureGroup[] = [
    {
        kind: "shared",
        title: "What we send",
        items: [
            "Actions such as onboarding steps, sign-ins, messages sent (not their content), tasks created, and screens opened, plus app, operating system, and device type",
            "Errors you saw, as a fixed code such as usage limit or timed out, never the message, and the model family (such as Claude Opus or GPT), kind of provider, and effort, never the exact model",
            "A random ID for this install. It stays the same whichever account you use, so PostHog can see which accounts are used on the same device",
            "Happy Cloud: a hash of your server's ID and your user ID, which Happy can match to your Happy Cloud account and which links your activity in that account across desktop and phone; a separate hash of the server's ID, to group events and count people per server; and your role there (owner or member)",
            "Happy relay account: an ID derived from your account's secret key, which Happy can't match to your account",
            "Your own computer: a hash of its agent's ID, and a separate hash to group events by computer",
            "Self-hosted team servers: no account or server ID",
            "Until you save your profile on a Happy Cloud server, events carry the install ID instead of the account hash, and the server hash is still sent. Happy Cloud events that belong to no server yet, such as signing in, carry the install ID and no server hash. A computer whose Happy Agent is too old to report an ID gets the install ID and no hash",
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
                    description="Happy's desktop, iOS, and Android apps send product analytics to PostHog so we can see which features people use, where onboarding loses people, and where the app breaks. We don't use your IP address for location (PostHog receives the IP of each request). Turning this off stops sending at once and deletes the install ID. Happy Agent, the program that runs agents on your computer, sends no analytics."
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
