import {
    happyAgentPolicyDocumentParse,
    type HappyAgentPolicy,
    type HappyAgentPolicyCategory,
    type HappyAgentPolicyCategoryInfo,
    type HappyAgentPolicyDocument,
} from "happy-desktop-state";

/** What a policy's form holds, exactly as it was typed. */
export interface HappyAgentPolicyDraft {
    readonly category: HappyAgentPolicyCategory;
    readonly description: string;
    readonly document: HappyAgentPolicyDocument;
}

/** What a category is called, as the server names it; one it does not list wears its own name. */
export function happyAgentPolicyCategoryLabel(
    categories: readonly HappyAgentPolicyCategoryInfo[],
    category: HappyAgentPolicyCategory,
): string {
    return categories.find((info) => info.category === category)?.label ?? category;
}

/** A new policy's form, starting from its category's example. */
export function happyAgentPolicyDraftCreate(
    info: HappyAgentPolicyCategoryInfo,
): HappyAgentPolicyDraft {
    return { category: info.category, description: "", document: info.example ?? "" };
}

/** The form of a policy as it stands. */
export function happyAgentPolicyDraftOf(policy: HappyAgentPolicy): HappyAgentPolicyDraft {
    return {
        category: policy.category,
        description: policy.description,
        document: policy.document ?? "",
    };
}

/**
 * A new policy's form on taking another category: its example comes with it,
 * unless the person has already written a document of their own.
 */
export function happyAgentPolicyDraftCategoryChange(
    draft: HappyAgentPolicyDraft,
    categories: readonly HappyAgentPolicyCategoryInfo[],
    category: HappyAgentPolicyCategory,
): HappyAgentPolicyDraft {
    const example = (name: HappyAgentPolicyCategory) =>
        categories.find((info) => info.category === name)?.example ?? "";
    return {
        ...draft,
        category,
        document: draft.document === example(draft.category) ? example(category) : draft.document,
    };
}

/** Whether the document can be sent at all: it is a JSON object. The server judges the rest. */
export function happyAgentPolicyDraftSendable(draft: HappyAgentPolicyDraft): boolean {
    return happyAgentPolicyDocumentParse(draft.document) !== undefined;
}
