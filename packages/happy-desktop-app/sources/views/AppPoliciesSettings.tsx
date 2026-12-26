import { formatDate, t } from "happy-desktop-i18n";
import type {
    HappyAgentPoliciesSnapshot,
    HappyAgentPoliciesStore,
    HappyAgentPolicy,
    HappyAgentPolicyAuthor,
} from "happy-desktop-state";
import { HappyAgentPoliciesSettings } from "happy-desktop-ui";

/** Settings › Policies on Happy Cloud, composed from its store. */
export function AppPoliciesSettings(props: {
    readonly snapshot: HappyAgentPoliciesSnapshot;
    readonly store: HappyAgentPoliciesStore;
    /** The names of the people on the team, by user ID, for who changed a policy. */
    readonly memberNames?: ReadonlyMap<string, string>;
}) {
    const { snapshot, store } = props;
    return (
        <HappyAgentPoliciesSettings
            canChange={snapshot.canChange}
            categories={snapshot.categories}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            loading={snapshot.loading}
            onPolicyCreate={(draft) => store.policyCreate(draft)}
            onPolicyDelete={(policyId, version) => store.policyDelete(policyId, version)}
            onPolicyEnabledChange={(policyId, version, enabled) =>
                store.policyEnabledUpdate(policyId, version, enabled)
            }
            onPolicyUpdate={(policyId, version, draft) =>
                store.policyUpdate(policyId, version, {
                    description: draft.description,
                    document: draft.document,
                })
            }
            policies={snapshot.policies.map((policy) => ({
                policy,
                changed: changedText(policy, props.memberNames),
            }))}
        />
    );
}

/** Who changed a policy last and when, named where the reader knows the name. */
function changedText(
    policy: HappyAgentPolicy,
    memberNames: ReadonlyMap<string, string> | undefined,
): string {
    const when =
        policy.updatedAt > 0
            ? formatDate(policy.updatedAt, { month: "short", day: "numeric" })
            : undefined;
    const who = authorText(policy.updatedBy ?? policy.createdBy, memberNames);
    return [who === undefined ? undefined : t().app.policies.changedBy({ who }), when]
        .filter(Boolean)
        .join(" · ");
}

function authorText(
    author: HappyAgentPolicyAuthor | null,
    memberNames: ReadonlyMap<string, string> | undefined,
): string | undefined {
    if (!author) return undefined;
    const person = author.userId === null ? undefined : memberNames?.get(author.userId);
    if (person !== undefined)
        return author.agentId === null ? person : t().app.policies.personAgent({ person });
    if (author.agentId !== null) return t().app.policies.anAgent;
    return author.userId === null ? undefined : t().app.policies.someoneOnTeam;
}
