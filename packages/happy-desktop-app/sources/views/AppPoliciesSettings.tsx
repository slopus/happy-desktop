import { formatDate, t } from "happy-desktop-i18n";
import type {
    HappyAgentPoliciesSnapshot,
    HappyAgentPoliciesStore,
    HappyAgentPolicy,
    HappyAgentPolicyAuthor,
    HappyAgentPolicyUpdateInput,
} from "happy-desktop-state";
import {
    happyAgentPolicyDraftBody,
    happyAgentPolicyDraftTargets,
    HappyAgentPoliciesSettings,
    type HappyAgentPolicyDraft,
} from "happy-desktop-ui";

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
            kinds={snapshot.kinds}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            loading={snapshot.loading}
            {...(snapshot.memoryNames ? { memoryNames: snapshot.memoryNames } : {})}
            names={snapshot.targetNames}
            objects={snapshot.objects}
            onKindLoad={(kind) => {
                store.schemaLoad(kind);
                store.objectsLoad(kind);
                // A memory policy's pickers offer the classes and predicates the reader may see.
                if (kind === "memory") store.memoryNamesLoad();
            }}
            onPolicyCreate={(draft) => policyWrite(draft, (input) => store.policyCreate(input))}
            onPolicyDelete={(policyId, version) => store.policyDelete(policyId, version)}
            onPolicyEnabledChange={(policyId, version, enabled) =>
                store.policyEnabledUpdate(policyId, version, enabled)
            }
            onPolicyUpdate={(policyId, version, draft) =>
                policyWrite(draft, (input) => store.policyUpdate(policyId, version, input))
            }
            schemas={snapshot.schemas}
            policies={snapshot.policies.map((policy) => ({
                policy,
                changed: changedText(policy, props.memberNames),
            }))}
        />
    );
}

/**
 * What a form holds as the targets, mode, description and decision one write
 * sends. A draft the form would not let through cannot reach here.
 */
function policyWrite(
    draft: HappyAgentPolicyDraft,
    send: (input: HappyAgentPolicyUpdateInput) => Promise<void>,
): Promise<void> {
    const targets = happyAgentPolicyDraftTargets(draft);
    const body = happyAgentPolicyDraftBody(draft);
    if (targets === undefined || body === undefined)
        return Promise.reject(new Error(t().app.policies.unfinished));
    return send({ targets, mode: draft.mode, description: draft.description.trim(), body });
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
