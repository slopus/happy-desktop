import {
    happyAgentPoliciesFor,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyStatus,
} from "happy-desktop-state";
import { happyAgentPolicyActionViews, type HappyAgentPolicyNotice } from "happy-desktop-ui";

/**
 * What the policies covering one object mean for it: the decided actions its
 * row wears, and the policies read in full on its own page. Nothing where no
 * policy covers it, so an object under no policy wears no mark.
 */
export function appPolicyNotice(
    policies: HappyAgentPoliciesSnapshot,
    kind: HappyAgentPolicyKind,
    objectId: string,
    status: HappyAgentPolicyStatus | undefined,
): HappyAgentPolicyNotice | undefined {
    if (status === undefined) return undefined;
    return {
        actions: happyAgentPolicyActionViews(status),
        policies: happyAgentPoliciesFor(policies.policies, kind, objectId),
        names: policies.targetNames,
    };
}

/** The notice as an object's optional `policy` field, ready to spread into it. */
export function appPolicyNoticeField(
    policies: HappyAgentPoliciesSnapshot,
    kind: HappyAgentPolicyKind,
    objectId: string,
    status: HappyAgentPolicyStatus | undefined,
): { readonly policy?: HappyAgentPolicyNotice } {
    const policy = appPolicyNotice(policies, kind, objectId, status);
    return policy ? { policy } : {};
}
