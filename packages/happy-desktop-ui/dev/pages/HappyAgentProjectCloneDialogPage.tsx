import type { ReactNode } from "react";
import { HappyAgentProjectCloneDialog } from "../../src/HappyAgentProjectCloneDialog";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-256";

/** Gives each fixed overlay a desktop-sized, clipping-safe specimen window. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                border: "1px solid var(--surface-pressed-overlay)",
                borderRadius: "8px",
                height: "420px",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "760px",
            }}
        >
            {children}
        </div>
    );
}

const handlers = {
    onBack: () => undefined,
    onClose: () => undefined,
    onProviderSelect: () => undefined,
    onRepositoryChange: () => undefined,
    onSubmit: () => undefined,
};

export function HappyAgentProjectCloneDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Choose GitHub, GitLab, or a custom source, then enter an HTTPS or SSH repository address for a Happy Agent to clone."
            title="HappyAgentProjectCloneDialog"
        >
            <Specimen
                detail="480px · choose a repository source"
                label="Sources"
                number="01"
                stage="app"
            >
                {frame(<HappyAgentProjectCloneDialog {...handlers} repository="" />)}
            </Specimen>

            <Specimen
                detail="480px · request in flight · controls inert"
                label="Cloning"
                number="02"
                stage="app"
            >
                {frame(
                    <HappyAgentProjectCloneDialog
                        {...handlers}
                        provider="github"
                        repository="anthropics/claude-code"
                        submitting
                    />,
                )}
            </Specimen>

            <Specimen
                detail="480px · clone error remains beside the retained repository"
                label="Error"
                number="03"
                stage="app"
            >
                {frame(
                    <HappyAgentProjectCloneDialog
                        {...handlers}
                        provider="github"
                        error="GitHub could not find a repository at that address."
                        repository="octo-org/missing-project"
                    />,
                )}
            </Specimen>

            <Specimen
                detail="480px · Happy Agent offline · clear reason shown and submission unavailable"
                label="Unavailable"
                number="04"
                stage="app"
            >
                {frame(
                    <HappyAgentProjectCloneDialog
                        {...handlers}
                        provider="custom"
                        repository="git@gitee.com:youquinc/wandou-api.git"
                        submitDisabledReason="This Happy Agent is reconnecting. Try again when it is online."
                    />,
                )}
            </Specimen>

            {(["github", "gitlab", "custom"] as const).map((provider, index) => (
                <Specimen
                    detail="480px · source-specific placeholder and help · Clone project disabled"
                    label={provider}
                    number={`0${index + 5}`}
                    stage="app"
                    key={provider}
                >
                    {frame(
                        <HappyAgentProjectCloneDialog
                            {...handlers}
                            provider={provider}
                            repository=""
                        />,
                    )}
                </Specimen>
            ))}
        </ComponentPage>
    );
}
