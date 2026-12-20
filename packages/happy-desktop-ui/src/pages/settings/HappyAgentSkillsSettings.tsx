import { compareText, t } from "happy-desktop-i18n";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { EmptyState } from "../../EmptyState";
import { FilePreview, type FilePreviewContent, type FilePreviewKind } from "../../FilePreview";
import { FileTree, type FileTreeNode } from "../../FileTree";
import { Icon } from "../../Icon";
import { ScrollArea } from "../../Scrollbar";
import { Spinner } from "../../Spinner";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One skill in Settings › Skills. */
export interface HappyAgentSkillRow {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    /** Why agents cannot use it, in place of nothing: an invalid skill still lists. */
    readonly problem?: string;
    /** A quiet word beside the name saying where it comes from, such as its plugin. */
    readonly source?: string;
}

/** A block of skills from one place: the server's own, the team's, the reader's, or the rest. */
export interface HappyAgentSkillsSection {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly skills: readonly HappyAgentSkillRow[];
    /** What an empty section says; a section without it is left out while empty. */
    readonly empty?: string;
}

export interface HappyAgentSkillsSettingsProps {
    /** The first read is still out. */
    readonly loading: boolean;
    /** Why the skills could not be read; skills already read stay under it. */
    readonly error?: string;
    readonly sections: readonly HappyAgentSkillsSection[];
    onSkillOpen: (skillId: string) => void;
}

/**
 * Settings › Skills: what agents know how to do, by where each skill comes
 * from. Read-only — agents write skills — and a row opens the skill's files.
 */
export function HappyAgentSkillsSettings(props: HappyAgentSkillsSettingsProps) {
    const words = t().settingsGeneral.skills;
    const error = props.error ? (
        <Banner tone="danger" title={words.unavailable}>
            {props.error}
        </Banner>
    ) : null;
    if (props.loading)
        return (
            error ?? (
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>{words.reading}</span>
                </Box>
            )
        );
    const shown = props.sections.filter(
        (section) => section.skills.length > 0 || section.empty !== undefined,
    );
    return (
        <>
            {error}
            {shown.map((section) => (
                <HappyAgentSettingsSection
                    description={section.description}
                    key={section.id}
                    title={section.title}
                >
                    <Box
                        className="happy-agent-skills__list"
                        data-happy-desktop-ui="happy-agent-skills-list"
                    >
                        {section.skills.length === 0 ? (
                            <p className="happy-agent-skills__none">{section.empty}</p>
                        ) : (
                            section.skills.map((skill) => (
                                <HappyAgentSkillItem
                                    key={skill.id}
                                    onOpen={props.onSkillOpen}
                                    skill={skill}
                                />
                            ))
                        )}
                    </Box>
                </HappyAgentSettingsSection>
            ))}
        </>
    );
}

function HappyAgentSkillItem(props: {
    readonly skill: HappyAgentSkillRow;
    onOpen: (skillId: string) => void;
}) {
    const skill = props.skill;
    return (
        <button
            className="happy-agent-skills__row"
            data-happy-desktop-ui="happy-agent-skill"
            data-invalid={skill.problem === undefined ? undefined : ""}
            onClick={() => props.onOpen(skill.id)}
            type="button"
        >
            <span className="happy-agent-skills__text">
                <span className="happy-agent-skills__title">
                    <span className="happy-agent-skills__name">{skill.name}</span>
                    {skill.source ? (
                        <span className="happy-agent-skills__tag">{skill.source}</span>
                    ) : null}
                </span>
                {skill.description ? (
                    <span className="happy-agent-skills__description">{skill.description}</span>
                ) : null}
                {skill.problem ? (
                    <span className="happy-agent-skills__problem">{skill.problem}</span>
                ) : null}
            </span>
            <span aria-hidden="true" className="happy-agent-skills__row-actions">
                <Icon name="chevron-right" size={16} />
            </span>
        </button>
    );
}

/** One file of the open skill. */
export interface HappyAgentSkillFileRow {
    /** Relative to the skill's folder. */
    readonly path: string;
}

export type HappyAgentSkillFilesView =
    | { readonly kind: "reading" }
    | { readonly kind: "ready"; readonly files: readonly HappyAgentSkillFileRow[] }
    | { readonly kind: "failed"; readonly message: string };

export interface HappyAgentSkillPageProps {
    readonly description: string;
    /** The folder agents read the skill at, such as `/skills/team/deploy/`. */
    readonly folder: string;
    readonly problem?: string;
    /** The skill's own file, which the tree lists first, apart from the rest. */
    readonly mainFile: string;
    readonly files: HappyAgentSkillFilesView;
    /** The file shown beside the tree. */
    readonly filePath: string;
    readonly content: FilePreviewContent;
    /** What the bytes turned out to be, when their name would say otherwise. */
    readonly contentKind?: FilePreviewKind;
    /** The shown file's size, already in words. */
    readonly contentSize?: string;
    onFileOpen: (path: string) => void;
}

const MAIN_SECTION = "section:main";
const AUXILIARY_SECTION = "section:auxiliary";

/**
 * A skill's page inside Settings › Skills: what it is and its files as a small
 * tree beside the one shown. Its `SKILL.md` stands alone at the top as the main
 * file; the auxiliary files follow by folder. Read-only.
 */
export function HappyAgentSkillPage(props: HappyAgentSkillPageProps) {
    // Which folders the reader folded is a property of looking at the tree.
    const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
    const files = props.files;
    const words = t().settingsGeneral.skills;
    return (
        <Box className="happy-agent-skill" data-happy-desktop-ui="happy-agent-skill-page">
            <ScrollArea
                className="happy-agent-skill__aside"
                data-happy-desktop-ui="happy-agent-skill-aside"
            >
                <Box className="happy-agent-skill__aside-content">
                    <Box className="happy-agent-skill__about">
                        {props.description ? (
                            <p className="happy-agent-skill__description">{props.description}</p>
                        ) : null}
                        <code className="happy-agent-skill__folder" title={props.folder}>
                            {props.folder}
                        </code>
                    </Box>
                    {props.problem ? (
                        <Banner tone="danger" title={words.cantUse}>
                            {props.problem}
                        </Banner>
                    ) : null}
                    {files.kind === "failed" ? (
                        <Banner tone="danger" title={words.filesUnavailable}>
                            {files.message}
                        </Banner>
                    ) : (
                        <FileTree
                            label={words.files}
                            loading={files.kind === "reading"}
                            loadingLabel={words.readingFiles}
                            nodes={
                                files.kind === "ready"
                                    ? skillTree(files.files, props.mainFile, folded)
                                    : []
                            }
                            onOpen={props.onFileOpen}
                            onSelect={(id) => props.onFileOpen(id)}
                            onToggle={(id, expanded) => {
                                const next = new Set(folded);
                                if (expanded) next.delete(id);
                                else next.add(id);
                                setFolded(next);
                            }}
                            selectedId={props.filePath}
                        />
                    )}
                </Box>
            </ScrollArea>
            <Box className="happy-agent-skill__preview">
                {files.kind === "failed" ? (
                    <EmptyState
                        description={words.nothingToShowDescription}
                        icon="doc"
                        size="panel"
                        title={words.nothingToShow}
                    />
                ) : (
                    <FilePreview
                        content={props.content}
                        {...(props.contentKind === undefined ? {} : { kind: props.contentKind })}
                        path={props.filePath}
                        {...(props.contentSize === undefined ? {} : { size: props.contentSize })}
                    />
                )}
            </Box>
        </Box>
    );
}

/**
 * The tree the page draws: the main file in a section of its own, then the
 * auxiliary files by folder under theirs. A node's id is its path, which is
 * what opening it names; a folder's is its path with a trailing slash, so no
 * folder is ever mistaken for a file.
 */
function skillTree(
    files: readonly HappyAgentSkillFileRow[],
    mainFile: string,
    folded: ReadonlySet<string>,
): readonly FileTreeNode[] {
    const words = t().settingsGeneral.skills;
    const main = files.filter((file) => file.path === mainFile);
    const auxiliary = files.filter((file) => file.path !== mainFile);
    type Folder = { readonly folders: Map<string, Folder>; readonly files: string[] };
    const root: Folder = { folders: new Map(), files: [] };
    for (const file of auxiliary) {
        const segments = file.path.split("/");
        let folder = root;
        for (const segment of segments.slice(0, -1)) {
            let child = folder.folders.get(segment);
            if (!child) {
                child = { folders: new Map(), files: [] };
                folder.folders.set(segment, child);
            }
            folder = child;
        }
        folder.files.push(file.path);
    }
    const nodesOf = (folder: Folder, prefix: string): FileTreeNode[] => [
        ...[...folder.folders.entries()]
            .sort(([a], [b]) => compareText(a, b))
            .map(([name, child]): FileTreeNode => {
                const id = `${prefix}${name}/`;
                return {
                    id,
                    name,
                    kind: "directory",
                    expanded: !folded.has(id),
                    children: nodesOf(child, id),
                };
            }),
        ...folder.files
            .sort((a, b) => compareText(a, b))
            .map(
                (path): FileTreeNode => ({
                    id: path,
                    name: path.slice(path.lastIndexOf("/") + 1),
                    kind: "file",
                }),
            ),
    ];
    return [
        ...(main.length === 0
            ? []
            : [
                  {
                      id: MAIN_SECTION,
                      name: words.mainFile,
                      kind: "section" as const,
                      count: main.length,
                      expanded: !folded.has(MAIN_SECTION),
                      children: main.map(
                          (file): FileTreeNode => ({
                              id: file.path,
                              name: file.path,
                              kind: "file",
                          }),
                      ),
                  },
              ]),
        ...(auxiliary.length === 0
            ? []
            : [
                  {
                      id: AUXILIARY_SECTION,
                      name: words.auxiliaryFiles,
                      kind: "section" as const,
                      count: auxiliary.length,
                      expanded: !folded.has(AUXILIARY_SECTION),
                      children: nodesOf(root, ""),
                  },
              ]),
    ];
}
