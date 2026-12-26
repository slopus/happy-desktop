import type { HappyAgentPluginInstallation } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { HappyAgentPolicySection } from "../settings/HappyAgentPolicyNotices";
import type { HappyAgentPluginPageProps } from "./HappyAgentPluginPage";
import { pluginInstallationTitle } from "./pluginPresentation";

/**
 * The policies of a plugin's installations, the last thing on its page: under
 * each installation's name, what applies to it, and the way to look up one of
 * its tools. Nothing where no installation has either, and never for a
 * feature, which policies do not cover.
 */
export function PluginPolicies(props: {
    readonly installations: readonly HappyAgentPluginInstallation[];
    readonly policies?: HappyAgentPluginPageProps["policies"];
    readonly onPoliciesOpen?: HappyAgentPluginPageProps["onPoliciesOpen"];
    /** The section's and heading's classes, each page having its own. */
    readonly className: string;
    readonly headingClassName: string;
}) {
    const { onPoliciesOpen } = props;
    const shown = props.installations.flatMap((installation) => {
        const policies = props.policies?.get(installation.id)?.policies ?? [];
        return installation.kind !== "feature" && (policies.length > 0 || onPoliciesOpen)
            ? [{ installation, policies, title: pluginInstallationTitle(installation) }]
            : [];
    });
    if (shown.length === 0) return null;
    return (
        <section className={props.className} data-happy-desktop-ui="happy-agent-plugin-policies">
            <h2 className={props.headingClassName}>{t().settingsAccess.policies.title}</h2>
            <div className="happy-agent-plugins__cards">
                {shown.map(({ installation, policies, title }) => (
                    <article className="happy-agent-plugin-card" key={installation.id}>
                        <header className="happy-agent-plugin-card__header">
                            <span className="happy-agent-plugin-card__title">{title}</span>
                            {onPoliciesOpen ? (
                                <span className="happy-agent-plugin-card__actions">
                                    <Button
                                        icon="search"
                                        onClick={() => onPoliciesOpen(installation.id, title)}
                                        size="small"
                                        variant="secondary"
                                    >
                                        {t().settingsAccess.policyCheck.search}
                                    </Button>
                                </span>
                            ) : null}
                        </header>
                        <HappyAgentPolicySection policies={policies} />
                    </article>
                ))}
            </div>
        </section>
    );
}
