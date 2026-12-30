import { formatLocale, t } from "happy-desktop-i18n";
import type { HappyVoicePlugin } from "happy-desktop-state";
import { Button } from "./Button";
import { FormRow } from "./FormRow";
import { HappyAgentSettingsSection } from "./pages/settings/HappyAgentSettingsShell";

/** The server quotes USD millionths. Keep any digits beyond cents in the quoted rate. */
export function voiceRateText(pricePerMinuteMicros: number): string {
    const price = new Intl.NumberFormat(formatLocale(), {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
    }).format(pricePerMinuteMicros / 1_000_000);
    return t().conversation.call.voiceRate({ price });
}

/** Cloud selects its provider and access. The plugin page owns installation and removal. */
export function HappyVoiceSettings(props: {
    readonly plugins: readonly HappyVoicePlugin[];
    readonly offer: HappyVoicePlugin | undefined;
    readonly onPluginsOpen?: () => void;
}) {
    const words = t().conversation.call;
    const { offer } = props;
    const providers = offer
        ? [offer, ...props.plugins.filter((entry) => entry.pluginId !== offer.pluginId)]
        : props.plugins;
    return (
        <HappyAgentSettingsSection title={t().conversation.gptLive.voiceCalls}>
            {providers.map((entry) => (
                <FormRow
                    key={entry.pluginId}
                    label={entry.name}
                    description={words.voiceProvider({
                        provider: entry.provider,
                        rate: voiceRateText(entry.pricePerMinuteMicros),
                    })}
                    control={
                        entry === offer
                            ? words.voiceSelected
                            : entry.enabled
                              ? words.voiceEnabled
                              : words.voiceDisabled
                    }
                />
            ))}
            <FormRow
                label="Happy Voice"
                description={offer ? words.voiceTerms : words.voiceUnavailable}
                control={
                    props.onPluginsOpen ? (
                        <Button onClick={props.onPluginsOpen} variant="secondary" size="small">
                            {t().app.settings.categories.plugins.label}
                        </Button>
                    ) : null
                }
            />
        </HappyAgentSettingsSection>
    );
}
