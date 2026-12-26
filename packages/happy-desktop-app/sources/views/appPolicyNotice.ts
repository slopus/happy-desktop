import {
    happyAgentPoliciesNamed,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentPolicyStatus,
} from "happy-desktop-state";
import { happyAgentPolicyActionViews, type HappyAgentPolicyNotice } from "happy-desktop-ui";

/**
 * What the policies covering one object mean for it: the decided actions its
 * row wears, and the policies described on its own page. Nothing where no
 * policy covers it, so an object under no policy wears no mark.
 */
export function appPolicyNotice(
    policies: HappyAgentPoliciesSnapshot,
    status: HappyAgentPolicyStatus | undefined,
): HappyAgentPolicyNotice | undefined {
    if (status === undefined) return undefined;
    return {
        actions: happyAgentPolicyActionViews(status),
        policies: happyAgentPoliciesNamed(policies.policies, status.policies),
    };
}

/** The notice as an object's optional `policy` field, ready to spread into it. */
export function appPolicyNoticeField(
    policies: HappyAgentPoliciesSnapshot,
    status: HappyAgentPolicyStatus | undefined,
): { readonly policy?: HappyAgentPolicyNotice } {
    const policy = appPolicyNotice(policies, status);
    return policy ? { policy } : {};
}
