import { formatDate } from "happy-desktop-i18n";
import type {
    HappyAgentClockStore,
    HappyAgentClusterSecret,
    HappyAgentClusterSecretsSnapshot,
    HappyAgentClusterSecretsStore,
    HappyAgentPoliciesSnapshot,
} from "happy-desktop-state";
import {
    happyAgentClusterSecretClockAt,
    HappyAgentClusterSecretSettings,
    type HappyAgentClusterSecretRow,
} from "happy-desktop-ui";
import { appPolicyNoticeField } from "./appPolicyNotice";

/** Stands in while no session ticks, when there is no secret to count down either. */
const CLOCK_STOPPED = happyAgentClusterSecretClockAt(0);

/** Settings › Secrets on Happy Cloud, composed from its catalog store. */
export function AppClusterSecretSettings(props: {
    readonly snapshot: HappyAgentClusterSecretsSnapshot;
    readonly store: HappyAgentClusterSecretsStore;
    /** The session's one ticking clock, which every expiry countdown reads. */
    readonly clock: HappyAgentClockStore | undefined;
    /** The server's policies, for the ones covering each secret. */
    readonly policies: HappyAgentPoliciesSnapshot;
    readonly unavailable?: string;
    /** A secret to open on arrival, as a tunnel's route links to it. */
    readonly openSecretId?: string;
    /** Leaves the opened secret's address once its dialog closes. */
    readonly onSecretClose?: () => void;
}) {
    const { snapshot, store } = props;
    const openSecretId = props.openSecretId;
    return (
        <HappyAgentClusterSecretSettings
            // A secret named by the address opens once, as the page arrives at it.
            key={openSecretId ?? ""}
            {...(openSecretId === undefined
                ? {}
                : { initialDialog: { kind: "edit", secretId: openSecretId } })}
            {...(props.onSecretClose ? { onDialogClose: props.onSecretClose } : {})}
            agents={{
                choicesRead: () => store.agentChoicesRead(),
                attach: (secretId, agentId) => store.secretAttach(secretId, agentId),
                detach: (secretId, agentId) => store.secretDetach(secretId, agentId),
            }}
            clock={props.clock ?? CLOCK_STOPPED}
            loading={snapshot.loading}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
            onSecretCodeRead={(secretId) => store.secretCodeRead(secretId)}
            onSecretCreate={(input) => store.secretCreate(input)}
            onSecretDelete={(secretId, version) => store.secretDelete(secretId, version)}
            onSecretOwnerChange={(secretId, version, owner) =>
                store.secretOwnerChange(secretId, version, owner)
            }
            onSecretUpdate={(secretId, version, input) =>
                store.secretUpdate(secretId, version, input)
            }
            oidc={snapshot.oidcSupported}
            owners={snapshot.owners}
            secrets={snapshot.secrets.map((secret) =>
                clusterSecretRow(secret, snapshot.serverClockOffset, props.policies),
            )}
        />
    );
}

/**
 * Catalog metadata with its timestamp localized for the list, and its expiry
 * moved from the cluster's clock onto this one by `serverClockOffset`, so a
 * countdown reaches zero when the cluster stops listing it. An agent the
 * cluster names no title for is left unnamed.
 */
export function clusterSecretRow(
    secret: HappyAgentClusterSecret,
    serverClockOffset: number,
    /** The server's policies; absent where the surface shows no policy marks. */
    policies?: HappyAgentPoliciesSnapshot,
): HappyAgentClusterSecretRow {
    const {
        expiresAt,
        reach,
        policy,
        ownerAgentId: _owner,
        sharedWithAgentIds: _shared,
        maxExpiresAt: _max,
        ...rest
    } = secret;
    return {
        ...rest,
        ...(policies ? appPolicyNoticeField(policies, policy) : {}),
        updatedAt: formatDate(secret.updatedAt, { dateStyle: "medium" }),
        ...(expiresAt === null ? {} : { expiresAt: expiresAt - serverClockOffset }),
        reach: {
            agents: reach.agents.map(({ id, name, via }) => ({
                id,
                via,
                ...(name === null ? {} : { name }),
            })),
            hidden: reach.hidden,
        },
    };
}
