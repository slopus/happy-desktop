import { useSyncExternalStore } from "react";
import type {
    HappyAgentClientToolPrompt,
    HappyAgentClientToolsStore,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import { ClientToolPromptDialog } from "happy-desktop-ui";
import type { AppHappyAgentDirectoryStore } from "../AppHappyAgentView";
import { messageReferenceEntities } from "../messageReferences";

/** The one question an agent's call to a client tool puts to the person, over the whole window. */
export function AppClientToolPrompt(props: {
    readonly store: HappyAgentClientToolsStore;
    readonly happyAgents: AppHappyAgentDirectoryStore;
}) {
    const { prompt } = useSyncExternalStore(
        props.store.subscribe,
        props.store.get,
        props.store.get,
    );
    // One dialog per call, so focus and scroll never carry from one to the next.
    return prompt ? (
        <Prompt
            happyAgents={props.happyAgents}
            key={prompt.callId}
            prompt={prompt}
            store={props.store}
        />
    ) : null;
}

function Prompt(props: {
    readonly prompt: HappyAgentClientToolPrompt;
    readonly store: HappyAgentClientToolsStore;
    readonly happyAgents: AppHappyAgentDirectoryStore;
}) {
    const { prompt, store } = props;
    const { happyAgents } = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const entry = happyAgents.find((candidate) => candidate.id === prompt.happyAgentId);
    const conversation = useConversationTitle(entry?.session?.workspace, prompt.agentId);
    return (
        <ClientToolPromptDialog
            attended={prompt.attended}
            conversation={conversation}
            onAllowAlways={() => store.promptAllowAlways(prompt.callId)}
            onAllowOnce={() => store.promptAllowOnce(prompt.callId)}
            onDeny={() => store.promptDeny(prompt.callId)}
            words={prompt.words}
            // Which server asks is worth saying only where there are several.
            {...(happyAgents.length > 1 && entry ? { server: entry.label } : {})}
        />
    );
}

const NOTHING = () => undefined;
const SUBSCRIBE_NONE = () => NOTHING;

/** The reader's own title for a conversation, read by ID when their list does not hold it. */
function useConversationTitle(
    workspace: HappyAgentWorkspaceStore | undefined,
    agentId: string,
): string | undefined {
    const titles = workspace?.agentTitles();
    const listed = () => messageReferenceEntities(workspace?.get().list).agents.get(agentId)?.label;
    const known = useSyncExternalStore(workspace?.subscribe ?? SUBSCRIBE_NONE, listed, listed);
    const read = useSyncExternalStore(
        titles?.subscribe ?? SUBSCRIBE_NONE,
        () => titles?.get().get(agentId),
        () => titles?.get().get(agentId),
    );
    if (known !== undefined) return known;
    titles?.request([agentId]);
    return read?.type === "ready" ? read.title : undefined;
}
