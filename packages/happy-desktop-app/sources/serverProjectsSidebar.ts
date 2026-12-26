import {
    happyAgentEntityTile,
    type HappyAgentServerProject,
    type HappyAgentServerProjectsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { HappyAgentServerProjectView, SidebarItem, SidebarSection } from "happy-desktop-ui";

/*
 * A Happy Cloud server's own projects are tabs like its chats, Spaces and
 * channels: each one a row of the server-driven sidebar keyed `project:<id>`,
 * the same key its layout keeps it under. Each is also a row of the Projects
 * section, `server-project:<id>`, in the order the person arranged it on this
 * device. A Happy Agent's own projects are groups, whose rows the sidebar
 * keys by connection and group, so the two never meet.
 */

const TAB_PREFIX = "project:";
const SECTION_ROW_PREFIX = "server-project:";
export const SERVER_PROJECTS_SECTION = "server-projects";

export function serverProjectRowId(projectId: string): `project:${string}` {
    return `${TAB_PREFIX}${projectId}`;
}

export function serverProjectSectionRowId(projectId: string): string {
    return `${SECTION_ROW_PREFIX}${projectId}`;
}

/** The project a sidebar row opens, its tab's or its Projects section's; undefined for any other. */
export function serverProjectRowParse(rowId: string): string | undefined {
    if (rowId.startsWith(TAB_PREFIX)) return rowId.slice(TAB_PREFIX.length);
    if (rowId.startsWith(SECTION_ROW_PREFIX)) return rowId.slice(SECTION_ROW_PREFIX.length);
    return undefined;
}

/** A project's face, as its row and its page wear it. */
function faceOf(
    project: HappyAgentServerProject,
): Pick<SidebarItem, "imageUrl" | "imageTile" | "icon"> {
    if (project.avatar === null) return { icon: "folder" };
    const tile = happyAgentEntityTile(project.avatar.icon);
    return { imageUrl: project.avatar.url, ...(tile === undefined ? {} : { imageTile: tile }) };
}

/**
 * Every project on the server as its tab's row, newest first, while its
 * `projects` flag is on; none while it is off or not yet known.
 */
export function serverProjectRows(snapshot: HappyAgentServerProjectsSnapshot): SidebarItem[] {
    if (!snapshot.enabled) return [];
    return snapshot.projects.map(
        (project): SidebarItem => ({
            id: serverProjectRowId(project.id),
            kind: "project",
            label: project.name,
            ...faceOf(project),
        }),
    );
}

/**
 * The Projects section: every project, in the order the person arranged it
 * on this device, which they drag to change; nothing while the server's
 * `projects` flag is off. Rows from elsewhere cannot be dropped into it.
 */
export function serverProjectsSections(
    snapshot: HappyAgentServerProjectsSnapshot,
): SidebarSection[] {
    if (!snapshot.enabled) return [];
    return [
        {
            id: SERVER_PROJECTS_SECTION,
            label: t().app.serverProjects.projects,
            acceptsDrops: false,
            items: snapshot.ordered.map(
                (project): SidebarItem => ({
                    id: serverProjectSectionRowId(project.id),
                    kind: "project",
                    label: project.name,
                    ...faceOf(project),
                    reorderable: true,
                }),
            ),
            ...(snapshot.error ? { error: snapshot.error.message } : {}),
        },
    ];
}

/** The row the new sidebar's Projects entry (`nav:projects`) heads its projects with. */
export const SERVER_PROJECTS_ENTRY_ROW = "server-projects-entry";

/**
 * The Projects entry of the new sidebar, where the server placed `nav:projects`:
 * a heading row with every project nested under it, in the order the person
 * arranged it on this device, which they drag to change. Nothing while the
 * server's `projects` flag is off.
 */
export function serverProjectsEntryRows(
    snapshot: HappyAgentServerProjectsSnapshot,
): SidebarItem[] | undefined {
    if (!snapshot.enabled) return undefined;
    return [
        {
            id: SERVER_PROJECTS_ENTRY_ROW,
            kind: "project",
            label: t().app.serverProjects.projects,
            icon: "folder",
            tint: "blue",
            reorderable: false,
        },
        ...snapshot.ordered.map(
            (project): SidebarItem => ({
                id: serverProjectSectionRowId(project.id),
                kind: "project",
                label: project.name,
                ...faceOf(project),
                depth: 1,
                reorderable: true,
            }),
        ),
    ];
}

/** One project as its page draws it, with its owner under the name the team knows them by. */
export function serverProjectView(
    project: HappyAgentServerProject,
    ownerName: string | undefined,
): HappyAgentServerProjectView {
    const face = faceOf(project);
    return {
        name: project.name,
        ...(face.imageUrl === undefined ? {} : { imageUrl: face.imageUrl }),
        ...(face.imageTile === undefined ? {} : { imageTile: face.imageTile }),
        ...(ownerName === undefined
            ? {}
            : { owner: { userId: project.ownerUserId, name: ownerName } }),
    };
}
