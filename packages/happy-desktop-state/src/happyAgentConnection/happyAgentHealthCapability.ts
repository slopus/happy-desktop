import type { HappyAgentHealth } from "./happyAgentSync.js";

/**
 * Capabilities a surface gates on: artifact covers, the feed's highlights, Gen UI secret forms (in artifacts and in inline cards), Gen UI action results, plugins, payments, pipelines, feature
 * plugins, provider sign-in, the repositories of joined tasks, who else
 * views a target, whether the person is at a device, whether each member is online (`presence`) and what they say they are up to (`userStatus`), where they are and on which device (`userLocation`), the tools this window offers agents, the team's handbook and its security pages, documents, todo
 * lists and calendars kept as artifacts, each person's activity in Settings › Usage, Gen UI forms,
 * GenUI Forms as one tray of everything a chat waits on (`genuiForms`),
 * the account's devices, agents' live activities, computer owners' decisions on
 * inline join cards, voice calls in Happy Messaging, private tasks, computer previews, and the
 * server's home cards, widgets: named live Gen UI cards the whole server sees, and icons of
 * their own on tasks, Happy Spaces, channels, and artifacts (`entityAvatars`), the server's
 * built-in icons for tasks, Spaces and channels (`entityIcons`), answering
 * and forwarding messages in Happy Messaging, forwarding them to an agent (`agentForwards`),
 * forwarding the messages of agents' conversations (`agentMessageForwards`), answering one of them (`agentReplies`), stickers, vaults of their own (`vaultsApi`), links that name a vault as one (`vaultLinks`), quests' missions, tasks, feeds and boards (`questMissions`), which agents may prove one of them to outside services (`questGrants`),
 * the settings of a task's, a bot's or an automaton's agent (`agentSettings`), who something is shared with (`sharePeople`), and private documents shared with people (`privateDocumentShares`).
 */
export type HappyAgentHealthCapabilityName =
    | "artifactCovers"
    | "feedHighlights"
    | "artifactSecretActions"
    | "inlineSecretActions"
    | "artifactActionResults"
    | "plugins"
    | "payments"
    | "subscriptions"
    | "pipelines"
    | "features"
    | "providerSignIn"
    | "taskRepositories"
    | "viewers"
    | "viewersPresence"
    | "presence"
    | "userStatus"
    | "userLocation"
    | "clientTools"
    | "spaces"
    | "handbook"
    | "handbookSecurity"
    | "artifactImages"
    | "taskDrafts"
    | "privateTasks"
    | "memberActivity"
    | "forms"
    | "genuiForms"
    | "accountDevices"
    | "activities"
    | "computeApprovalActions"
    | "calls"
    | "conversationMentions"
    | "readReceipts"
    | "messageWindow"
    | "reactions"
    | "hideSubtasksSetting"
    | "messagePins"
    | "searchV2"
    | "conversationReads"
    | "typing"
    | "inbox"
    | "sidebarLayout"
    | "sidebarSplits"
    | "sidebarFolders"
    | "sidebarFolderShares"
    | "sidebarFolderAvatars"
    | "sharePeople"
    | "privateDocumentShares"
    | "shares"
    | "previews"
    | "homeCards"
    | "widgets"
    | "entityAvatars"
    | "entityIcons"
    | "entityPictures"
    | "entityArt"
    | "entityEmoji"
    | "entityAvatarsEverywhere"
    | "channelMentions"
    | "channelReplies"
    | "channelForwards"
    | "agentForwards"
    | "agentMessageForwards"
    | "agentReplies"
    | "happyLinkPreviews"
    | "stickers"
    | "vaultsApi"
    | "vaultLinks"
    | "questMissions"
    | "questGrants"
    | "agentSettings"
    | "oidcSecrets"
    | "projectTasks";

/** Whether this daemon said it can; a daemon that has not said, or has not answered yet, cannot. */
export function happyAgentHealthCapability(
    health: HappyAgentHealth | undefined,
    name: HappyAgentHealthCapabilityName,
): boolean {
    // Happy Cloud says some, such as `pipelines`, that the daemon's protocol does not name, and
    // the daemon says `viewers` before the published protocol names it.
    const capabilities: Readonly<Record<string, unknown>> | undefined = health?.capabilities;
    return capabilities?.[name] === true;
}
