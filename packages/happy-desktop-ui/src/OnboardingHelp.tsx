import { t } from "happy-desktop-i18n";
import { use, useState } from "react";
import { MenuButton } from "./MenuButton";
import { SetupRestartContext } from "./SetupRestart";
import { SignOutDialog } from "./SignOutDialog";

const SIGN_OUT = "sign-out";

/** Where somebody stuck during first-run setup can go, and to whom. */
function helpLinks() {
    const words = t().onboarding.onboardingHelp;
    return [
        { id: "discord", label: words.askOnDiscord, url: "https://discord.gg/fX9WBAhyfD" },
        {
            id: "bra1n_dump",
            label: words.dmOnX({ handle: "@bra1n_dump" }),
            url: "https://x.com/bra1n_dump",
        },
        { id: "ex3ndr", label: words.dmOnX({ handle: "@Ex3NDR" }), url: "https://x.com/Ex3NDR" },
        {
            id: "issues",
            label: words.knownIssues,
            url: "https://github.com/slopus/happy/issues",
        },
    ] as const;
}

/** Somewhere to turn on every screen, without leaving the step you are on. */
export function OnboardingHelp(props: { onExternalOpen?(url: string): void }) {
    const words = t().onboarding.onboardingHelp;
    const links = helpLinks();
    return (
        <MenuButton
            align="end"
            icon="users"
            items={links.map((link) => ({ id: link.id, kind: "item", label: link.label }))}
            label={words.askQuestion}
            menuLabel={words.askQuestion}
            placement="above"
            onSelect={(id) => {
                const link = links.find((candidate) => candidate.id === id);
                if (link) props.onExternalOpen?.(link.url);
            }}
            size="medium"
            text={words.askQuestion}
            variant="ghost"
        />
    );
}

/**
 * The welcome's ⋯ in the window's top-right corner, as the phones have it:
 * what is not the point of the screen, kept off the screen itself: where to
 * get help and, on a screen with no corner for it, Sign out.
 */
export function OnboardingMore(props: {
    readonly className?: string;
    /** Offers the setup's Sign out here: the screen has no bottom-left corner for it. */
    readonly signOut?: boolean;
    onExternalOpen?(url: string): void;
}) {
    const links = helpLinks();
    const restart = use(SetupRestartContext);
    const [asking, askingSet] = useState(false);
    const signOut = props.signOut ? restart?.signOut : undefined;
    return (
        <>
            <MenuButton
                align="end"
                className={props.className}
                data-testid="onboarding-more"
                icon="more"
                items={[
                    ...links.map((link) => ({
                        id: link.id,
                        kind: "item" as const,
                        label: link.label,
                    })),
                    ...(signOut
                        ? [
                              { kind: "separator" as const },
                              {
                                  id: SIGN_OUT,
                                  kind: "item" as const,
                                  label: t().common.action.signOut,
                                  danger: true,
                              },
                          ]
                        : []),
                ]}
                label={t().common.word.more}
                menuLabel={t().onboarding.onboardingHelp.getHelp}
                onSelect={(id) => {
                    if (id === SIGN_OUT) return askingSet(true);
                    const link = links.find((candidate) => candidate.id === id);
                    if (link) props.onExternalOpen?.(link.url);
                }}
                placement="below"
                size="medium"
                variant="ghost"
            />
            {asking && signOut ? (
                <SignOutDialog
                    {...signOut}
                    onCancel={() => askingSet(false)}
                    onConfirm={() => {
                        askingSet(false);
                        restart?.onRestart();
                    }}
                />
            ) : null}
        </>
    );
}
