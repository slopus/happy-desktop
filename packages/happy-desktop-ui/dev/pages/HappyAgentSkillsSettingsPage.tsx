import type { ReactNode } from "react";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import {
    HappyAgentSkillPage,
    HappyAgentSkillsSettings,
    type HappyAgentSkillPageProps,
    type HappyAgentSkillsSection,
    type HappyAgentSkillsSettingsProps,
} from "../../src/pages/settings/HappyAgentSkillsSettings";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

export const componentNumber = "C-406";
const noop = () => undefined;
const WINDOW = { width: 1100, height: 760 } as const;

const CATEGORIES: readonly HappyAgentSettingsCategory[] =
    HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES.flatMap((category) =>
        category.id === "plugins"
            ? [
                  category,
                  { group: "Agents", icon: "spark", id: "skills", label: "Skills", tone: "teal" },
              ]
            : [category],
    );

const SECTIONS: readonly HappyAgentSkillsSection[] = [
    {
        id: "system",
        title: "System",
        description: "Built into Happy, for every agent on this server.",
        skills: [
            {
                id: "system.code-review",
                name: "code-review",
                description:
                    "Review a change the way the team does: blast radius first, then correctness, then style.",
            },
            {
                id: "system.sync-to-main",
                name: "sync-to-main",
                description: "Commit all work, rebase on main and push without force.",
            },
            {
                id: "system.visualize",
                name: "visualize",
                description: "Turn an explanation into a finished visual artifact.",
            },
        ],
    },
    {
        id: "team",
        title: "Team",
        description: "Written by agents for the whole team; every member's agents use them.",
        empty: "None yet. Ask an agent to write a skill for your team.",
        skills: [
            {
                id: "team.deploy",
                name: "deploy",
                description:
                    "Ship happy-cluster to production GKE: checks, build approval, set-image and verification.",
            },
            {
                id: "team.release-notes",
                name: "release-notes",
                description: "",
                problem: "SKILL.md has no `description` in its frontmatter.",
            },
        ],
    },
    {
        id: "personal",
        title: "Personal",
        description: "Yours alone: only agents acting for you use them.",
        empty: "None yet. Ask an agent to write a skill of your own.",
        skills: [],
    },
    {
        id: "other",
        title: "Other",
        description: "Brought by plugins, custom plugins and vaults.",
        skills: [
            {
                id: "app-store.ios-publish",
                name: "ios-publish",
                description: "Archive, sign and upload an iOS build to TestFlight.",
                source: "App Store Connect",
            },
            {
                id: "unifi.camera-snapshot",
                name: "camera-snapshot",
                description: "Take a snapshot from a UniFi Protect camera.",
                source: "unifi",
            },
        ],
    },
];

const DEPLOY_SKILL = `---
name: deploy
description: Ship happy-cluster to production GKE.
---

# Deploy happy-cluster

Follow these steps in order. Stop and report when a check fails.

1. Run the workspace checks in \`references/checklist.md\`.
2. Ask for build approval in the release thread.
3. Run \`scripts/set-image.sh\` with the new image digest.
4. Verify the rollout: every pod ready, \`/healthz\` green.

> Never deploy on a Friday afternoon.
`;

const SET_IMAGE = `#!/usr/bin/env bash
set -euo pipefail

digest="$1"
kubectl -n happy set image deploy/happy-cluster api="$digest"
kubectl -n happy rollout status deploy/happy-cluster --timeout=10m
`;

const DEPLOY_FILES: HappyAgentSkillPageProps["files"] = {
    kind: "ready",
    files: [
        { path: "SKILL.md" },
        { path: "assets/diagram.png" },
        { path: "references/checklist.md" },
        { path: "references/rollback.md" },
        { path: "scripts/set-image.sh" },
    ],
};

const DEPLOY: Omit<HappyAgentSkillPageProps, "filePath" | "content"> = {
    description:
        "Ship happy-cluster to production GKE: checks, build approval, set-image and verification.",
    folder: "/skills/team/deploy/",
    mainFile: "SKILL.md",
    files: DEPLOY_FILES,
    onFileOpen: noop,
};

const LIST_STATES: readonly {
    readonly key: string;
    readonly label: string;
    readonly props: HappyAgentSkillsSettingsProps;
}[] = [
    {
        key: "list",
        label: "Skills",
        props: { loading: false, sections: SECTIONS, onSkillOpen: noop },
    },
    {
        key: "loading",
        label: "Loading",
        props: { loading: true, sections: [], onSkillOpen: noop },
    },
    {
        key: "error",
        label: "Read failed",
        props: {
            loading: false,
            error: "Happy Agent could not be reached.",
            sections: SECTIONS.slice(0, 2),
            onSkillOpen: noop,
        },
    },
];

const PAGE_STATES: readonly {
    readonly key: string;
    readonly label: string;
    readonly name: string;
    readonly scope: string;
    readonly props: HappyAgentSkillPageProps;
}[] = [
    {
        key: "main",
        label: "Main file",
        name: "deploy",
        scope: "Team",
        props: {
            ...DEPLOY,
            filePath: "SKILL.md",
            content: { type: "text", text: DEPLOY_SKILL },
            contentSize: "412 B",
        },
    },
    {
        key: "script",
        label: "Auxiliary file",
        name: "deploy",
        scope: "Team",
        props: {
            ...DEPLOY,
            filePath: "scripts/set-image.sh",
            content: { type: "text", text: SET_IMAGE },
            contentSize: "171 B",
        },
    },
    {
        key: "binary",
        label: "Binary file",
        name: "deploy",
        scope: "Team",
        props: {
            ...DEPLOY,
            filePath: "assets/diagram.png",
            content: { type: "unavailable" },
            contentKind: "binary",
            contentSize: "48.2 KB",
        },
    },
    {
        key: "invalid",
        label: "Invalid skill",
        name: "release-notes",
        scope: "Team",
        props: {
            description: "",
            folder: "/skills/team/release-notes/",
            problem: "SKILL.md has no `description` in its frontmatter.",
            mainFile: "SKILL.md",
            files: { kind: "ready", files: [{ path: "SKILL.md" }] },
            filePath: "SKILL.md",
            content: { type: "text", text: "# Release notes\n\nWrite the notes for a release.\n" },
            contentSize: "48 B",
            onFileOpen: noop,
        },
    },
    {
        key: "reading",
        label: "Reading",
        name: "code-review",
        scope: "System",
        props: {
            description:
                "Review a change the way the team does: blast radius first, then correctness, then style.",
            folder: "/skills/system/code-review/",
            mainFile: "SKILL.md",
            files: { kind: "reading" },
            filePath: "SKILL.md",
            content: { type: "loading" },
            onFileOpen: noop,
        },
    },
];

function Shell(props: {
    readonly mode: ThemeMode;
    readonly children: ReactNode;
    readonly page?: { readonly name: string; readonly scope: string };
}) {
    return (
        <ThemeScope mode={props.mode}>
            <HappyAgentSettingsShell
                activeCategoryId="skills"
                categories={CATEGORIES}
                description="What agents know how to do, as folders under /skills"
                onCategorySelect={noop}
                onClose={noop}
                {...(props.page
                    ? {
                          body: "fill" as const,
                          parent: {
                              label: "Skills",
                              onOpen: noop,
                              path: [{ label: props.page.scope }],
                          },
                          title: props.page.name,
                      }
                    : { title: "Skills" })}
            >
                {props.children}
            </HappyAgentSettingsShell>
        </ThemeScope>
    );
}

export function HappyAgentSkillsSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    const lists = modes.flatMap((mode) => LIST_STATES.map((state) => ({ mode, state })));
    const pages = modes.flatMap((mode) => PAGE_STATES.map((state) => ({ mode, state })));
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Skills: the skills agents see, by where they come from (System, Team, Personal, then plugins and vaults), and a skill's page with its main file and auxiliary files beside the one shown. Read-only: agents write skills."
            title="Skills settings"
        >
            {lists.map(({ mode, state }, index) => (
                <FullScreenSpecimen
                    detail={`${mode} · ${String(WINDOW.width)} × ${String(WINDOW.height)}`}
                    key={`list-${mode}-${state.key}`}
                    label={`${state.label} · ${mode}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${mode}-skills-${state.key}-1100x760`}
                    window={WINDOW}
                >
                    <Shell mode={mode}>
                        <HappyAgentSkillsSettings {...state.props} />
                    </Shell>
                </FullScreenSpecimen>
            ))}
            {pages.map(({ mode, state }, index) => (
                <FullScreenSpecimen
                    detail={`${mode} · ${String(WINDOW.width)} × ${String(WINDOW.height)}`}
                    key={`page-${mode}-${state.key}`}
                    label={`Skill page · ${state.label} · ${mode}`}
                    number={String(lists.length + index + 1).padStart(2, "0")}
                    screen={`${mode}-skill-${state.key}-1100x760`}
                    window={WINDOW}
                >
                    <Shell mode={mode} page={{ name: state.name, scope: state.scope }}>
                        <HappyAgentSkillPage {...state.props} />
                    </Shell>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
