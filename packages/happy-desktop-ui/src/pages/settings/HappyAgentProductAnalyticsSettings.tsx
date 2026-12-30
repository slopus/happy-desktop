import { t } from "happy-desktop-i18n";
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
function productAnalyticsDisclosure(): readonly DataDisclosureGroup[] {
    const words = t().settingsGeneral.analytics;
    return [
        {
            kind: "shared",
            title: words.whatWeSend,
            items: [
                words.sendActions,
                words.sendErrors,
                words.sendInstallId,
                words.sendCloud,
                words.sendRelay,
                words.sendComputer,
                words.sendSelfHosted,
                words.sendUntilSaved,
            ],
        },
        {
            kind: "withheld",
            title: words.whatWeNeverSend,
            items: [
                words.neverMessages,
                words.neverFiles,
                words.neverName,
                words.neverNames,
                words.neverErrors,
                words.neverRecordings,
            ],
        },
    ];
}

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
    const words = t().settingsGeneral.analytics;
    return (
        <HappyAgentSettingsSection rows="cards" title={words.privacy}>
            <HappyAgentSettingsGroup>
                <FormRow
                    control={
                        <Switch
                            aria-label={words.share}
                            checked={props.enabled}
                            id="happy-agent-settings-product-analytics"
                            onChange={props.onChange}
                            size="small"
                        />
                    }
                    description={words.shareDescription}
                    htmlFor="happy-agent-settings-product-analytics"
                    label={words.share}
                    setting="share-analytics"
                />
                <details className="happy-product-analytics-policy">
                    <summary>{words.whatWeSend}</summary>
                    <DataDisclosure
                        data-testid="happy-agent-settings-product-analytics-disclosure"
                        groups={productAnalyticsDisclosure()}
                    />
                    <p>
                        <a
                            className="happy-product-analytics-policy__link"
                            href={PRIVACY_POLICY_URL}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            {words.privacyPolicy}
                        </a>
                    </p>
                </details>
            </HappyAgentSettingsGroup>
            {props.saveFailed ? (
                <Banner tone="danger" title={words.notSaved}>
                    {props.enabled ? words.notSavedOn : words.notSavedOff}
                </Banner>
            ) : null}
        </HappyAgentSettingsSection>
    );
}
