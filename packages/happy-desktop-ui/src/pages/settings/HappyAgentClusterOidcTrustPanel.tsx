import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { CopyButton } from "../../CopyButton";
import {
    happyAgentClusterOidcAudiencesText,
    type HappyAgentClusterOidcTrust,
} from "./happyAgentClusterSecretDraft";

/**
 * What a cloud is told to trust to accept an OIDC identity's tokens: issuer
 * and subject, each to copy, and the audiences it allows. A server that can issue no tokens now has
 * no issuer, and the panel says so in its place.
 */
export function HappyAgentClusterOidcTrustPanel(props: {
    readonly trust: HappyAgentClusterOidcTrust;
}) {
    const { trust } = props;
    const words = t().settingsAccess.secretOidc;
    const field = t().settingsAccess.secretField;
    return (
        <Box
            className="happy-agent-cluster-secret-panel"
            data-happy-desktop-ui="happy-agent-cluster-oidc-trust"
        >
            <span className="happy-agent-cluster-secret-form__label">{words.title}</span>
            <span className="happy-agent-cluster-secret-form__hint">{words.note}</span>
            {trust.issuer === null ? (
                <Banner tone="warning" title={words.noIssuerTitle}>
                    {words.noIssuerBody}
                </Banner>
            ) : (
                <TrustValue
                    copyLabel={words.copyIssuer}
                    label={field.issuer}
                    value={trust.issuer}
                />
            )}
            <TrustValue copyLabel={words.copySubject} label={field.subject} value={trust.subject} />
            <Box className="happy-agent-cluster-secret-panel__row">
                <span className="happy-agent-cluster-secret-panel__label">{field.audiences}</span>
                <span className="happy-agent-cluster-secret-panel__value">
                    {happyAgentClusterOidcAudiencesText(trust.audiences)}
                </span>
            </Box>
        </Box>
    );
}

function TrustValue(props: {
    readonly label: string;
    readonly value: string;
    readonly copyLabel: string;
}) {
    return (
        <Box className="happy-agent-cluster-secret-panel__row">
            <span className="happy-agent-cluster-secret-panel__label">{props.label}</span>
            <code className="happy-agent-cluster-secret-panel__value">{props.value}</code>
            <CopyButton label={props.copyLabel} text={props.value} />
        </Box>
    );
}
