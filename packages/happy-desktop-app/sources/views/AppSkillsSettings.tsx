import {
    HAPPY_AGENT_SKILL_MAIN_FILE,
    type HappyAgentSkill,
    type HappyAgentSkillOpen,
    type HappyAgentSkillScope,
    type HappyAgentSkillsSnapshot,
    type HappyAgentSkillsStore,
} from "happy-desktop-state";
import {
    HappyAgentSkillPage,
    HappyAgentSkillsSettings,
    type FilePreviewContent,
    type HappyAgentSkillRow,
    type HappyAgentSkillsSection,
} from "happy-desktop-ui";
import { fileSizeFormat } from "./HappyAgentToolMediaPreview";

/** Each scope's section, in the order Settings › Skills lists them. */
const SECTIONS: readonly {
    readonly scope: HappyAgentSkillScope;
    readonly title: string;
    readonly description: string;
    readonly empty?: string;
}[] = [
    {
        scope: "system",
        title: "System",
        description: "Built into Happy, for every agent on this server.",
    },
    {
        scope: "team",
        title: "Team",
        description: "Written by agents for the whole team; every member's agents use them.",
        empty: "None yet. Ask an agent to write a skill for your team.",
    },
    {
        scope: "personal",
        title: "Personal",
        description: "Yours alone: only agents acting for you use them.",
        empty: "None yet. Ask an agent to write a skill of your own.",
    },
    {
        scope: "other",
        title: "Other",
        description: "Brought by plugins, custom plugins and vaults.",
    },
];

/** Settings › Skills, composed from its store: the list, or the open skill's page. */
export function AppSkillsSettings(props: {
    readonly snapshot: HappyAgentSkillsSnapshot;
    readonly store: HappyAgentSkillsStore;
}) {
    const { snapshot, store } = props;
    const open = snapshot.open;
    const skill = open && skillOf(snapshot, open.skillId);
    if (open && skill)
        return (
            <HappyAgentSkillPage
                content={contentOf(open)}
                {...(open.content.kind === "binary" ? { contentKind: "binary" as const } : {})}
                {...sizeOf(open)}
                description={skill.description}
                filePath={open.filePath}
                files={open.files}
                folder={`/skills/${skill.path}/`}
                mainFile={HAPPY_AGENT_SKILL_MAIN_FILE}
                onFileOpen={(path) => store.fileOpen(path)}
                {...(skill.problem === undefined ? {} : { problem: skill.problem })}
            />
        );
    return (
        <HappyAgentSkillsSettings
            {...(snapshot.error === undefined ? {} : { error: snapshot.error })}
            loading={snapshot.support === "reading"}
            onSkillOpen={(skillId) => store.skillOpen(skillId)}
            sections={SECTIONS.map(
                (section): HappyAgentSkillsSection => ({
                    id: section.scope,
                    title: section.title,
                    description: section.description,
                    ...(section.empty === undefined ? {} : { empty: section.empty }),
                    skills: snapshot.skills
                        .filter((entry) => entry.scope === section.scope)
                        .map(skillRow),
                }),
            )}
        />
    );
}

/**
 * The open skill's page is a page inside Skills: its header is the way back,
 * through the section the skill is listed in.
 */
export function appSkillsHeading(
    snapshot: HappyAgentSkillsSnapshot,
    store: HappyAgentSkillsStore,
):
    | {
          readonly title: string;
          readonly parent: {
              readonly label: string;
              readonly onOpen: () => void;
              readonly path: readonly { readonly label: string }[];
          };
      }
    | undefined {
    const open = snapshot.open;
    const skill = open && skillOf(snapshot, open.skillId);
    if (!skill) return undefined;
    const section = SECTIONS.find((entry) => entry.scope === skill.scope);
    return {
        title: skill.name,
        parent: {
            label: "Skills",
            onOpen: () => store.skillClose(),
            path: section ? [{ label: section.title }] : [],
        },
    };
}

function skillOf(snapshot: HappyAgentSkillsSnapshot, skillId: string): HappyAgentSkill | undefined {
    return snapshot.skills.find((skill) => skill.id === skillId);
}

/** A row; outside the server's own scopes it names its plugin, or the folder it is in. */
function skillRow(skill: HappyAgentSkill): HappyAgentSkillRow {
    const source = skill.scope === "other" ? (skill.pluginName ?? skill.pack) : undefined;
    return {
        id: skill.id,
        name: skill.name,
        description: skill.description,
        ...(skill.problem === undefined ? {} : { problem: skill.problem }),
        ...(source ? { source } : {}),
    };
}

function contentOf(open: HappyAgentSkillOpen): FilePreviewContent {
    switch (open.content.kind) {
        case "reading":
            return { type: "loading" };
        case "text":
            return { type: "text", text: open.content.text };
        case "binary":
            return { type: "unavailable" };
        case "failed":
            return { type: "error", message: open.content.message };
    }
}

function sizeOf(open: HappyAgentSkillOpen): { readonly contentSize?: string } {
    if (open.files.kind !== "ready") return {};
    const file = open.files.files.find((entry) => entry.path === open.filePath);
    return file ? { contentSize: fileSizeFormat(file.size) } : {};
}
