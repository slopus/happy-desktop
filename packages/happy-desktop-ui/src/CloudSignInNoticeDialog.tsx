import { t } from "happy-desktop-i18n";
import type { CSSProperties, ReactNode } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import { Modal, type ModalTone } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

/** One Happy team the signed-in account belongs to. */
export type CloudSignInNoticeTeam = {
    /** The WorkOS organization ID. */
    id: string;
    name: string;
    /**
     * This team's saved connection, if there is one, with its live status. A
     * saved connection on its own says nothing about reachability.
     */
    connection?: {
        label: string;
        status: "connected" | "connecting" | "disconnected" | "error";
    };
};

/** Why a sign-in did not finish, as the daemon's typed answer reported it. */
export type CloudSignInNoticeFailure =
    | "declined"
    | "expired"
    | "notWaiting"
    | "rejected"
    | "unavailable"
    | "failed";

/** Where this computer's Happy account stands, which decides how a fresh sign-in is offered. */
export type CloudSignInNoticeAccount =
    | { status: "signedOut" }
    | { status: "signingIn" }
    | { status: "signedIn"; email: string }
    | { status: "unavailable" };

/** What the notice is telling the reader. Every state renders from props alone. */
export type CloudSignInNoticeView =
    /** Happy Agent is completing a callback this window recognized. */
    | { kind: "completing" }
    /** A fresh sign-in is open in the browser and has not come back yet. */
    | { kind: "waiting"; error?: string }
    | {
          kind: "signedIn";
          email?: string;
          /** Absent when this sign-in's connection does not list teams, such as a team server. */
          teams?:
              | { status: "loading" }
              | { status: "error"; message: string }
              | { status: "ready"; teams: readonly CloudSignInNoticeTeam[] };
      }
    /**
     * The browser returned a sign-in this window did not start. It was not
     * used, and the only way forward is a fresh sign-in started here.
     */
    | { kind: "unmatched"; account: CloudSignInNoticeAccount }
    | { kind: "failed"; reason: CloudSignInNoticeFailure };

export type CloudSignInNoticeChiefOfStaff = (
    | { status: "available" }
    /** A handoff is in flight; `teamId` names the team row that asked, if one did. */
    | { status: "pending"; teamId?: string }
    | { status: "unavailable"; reason: string }
) & {
    /** The Chief of Staff bot's live name, while This computer's Happy Agent lists one. */
    name?: string;
};

export type CloudSignInNoticeDialogProps = {
    view: CloudSignInNoticeView;
    chiefOfStaff: CloudSignInNoticeChiefOfStaff;
    onClose: () => void;
    /** Hands the failure to the Chief of Staff. */
    onChiefOfStaffAsk: () => void;
    /** Hands one team that isn't added yet to the Chief of Staff to connect. */
    onTeamConnect: (teamId: string) => void;
    /** Starts a fresh sign-in that this window records and can match. */
    onSignIn: () => void;
    /** Shows the teams of an account that is already signed in. */
    onTeamsCheck: () => void;
    onConnectionOpen: (teamId: string) => void;
    onAccountSettingsOpen: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

function failures(): Record<
    CloudSignInNoticeFailure,
    { title: string; body: string; retry: string; chiefOfStaff: boolean }
> {
    const words = t().onboarding.cloudSignInNotice;
    const tryAgain = t().common.action.tryAgain;
    return {
        declined: {
            body: words.declinedBody,
            chiefOfStaff: false,
            retry: tryAgain,
            title: words.declinedTitle,
        },
        expired: {
            body: words.expiredBody,
            chiefOfStaff: true,
            retry: words.signInAgain,
            title: words.expiredTitle,
        },
        failed: {
            body: words.failedBody,
            chiefOfStaff: true,
            retry: tryAgain,
            title: words.failedTitle,
        },
        notWaiting: {
            body: words.notWaitingBody,
            chiefOfStaff: true,
            retry: words.signInAgain,
            title: words.notWaitingTitle,
        },
        rejected: {
            body: words.rejectedBody,
            chiefOfStaff: true,
            retry: tryAgain,
            title: words.rejectedTitle,
        },
        unavailable: {
            body: words.unavailableBody,
            chiefOfStaff: true,
            retry: tryAgain,
            title: words.failedTitle,
        },
    };
}

/** "Connected" only from the live status; a saved connection alone is "Added". */
function connectionWords(team: CloudSignInNoticeTeam): string {
    const words = t().onboarding.cloudSignInNotice;
    if (team.connection === undefined) return words.notAdded;
    return team.connection.status === "connected" ? words.connected : words.added;
}

interface Presentation {
    title: string;
    icon: IconName;
    tone: ModalTone;
    body: ReactNode;
    /** Absent for a notice whose actions sit in its body. */
    footer?: ReactNode;
}

/**
 * C-301 CloudSignInNoticeDialog — the centered notice for a Happy account
 * sign-in that came back to the app.
 *
 * It says only what the app knows. A completed sign-in shows "Your teams":
 * the account's teams against the saved connections, joined by organization
 * ID, not-added teams first. Each row carries its own action: a team that
 * isn't added asks the Chief of Staff to connect it, and one already added
 * opens.
 * A sign-in this window didn't start is never used; the only way forward is a
 * fresh sign-in started here. A failure names its reason and offers a direct
 * retry. The notice closes only through Close, Escape, or an action, never
 * through a stray click on the dim.
 */
export function CloudSignInNoticeDialog(props: CloudSignInNoticeDialogProps) {
    const presentation = present(props);
    return (
        <ModalOverlay onEscape={props.onClose}>
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={presentation.footer}
                icon={presentation.icon}
                onClose={props.onClose}
                size="medium"
                style={props.style}
                title={presentation.title}
                tone={presentation.tone}
            >
                <div
                    className="cloud-sign-in-notice__body"
                    data-happy-desktop-ui="cloud-sign-in-notice-body"
                >
                    {presentation.body}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

function paragraph(text: string): ReactNode {
    return (
        <p className="cloud-sign-in-notice__text" data-happy-desktop-ui="cloud-sign-in-notice-text">
            {text}
        </p>
    );
}

function chiefOfStaffName(props: CloudSignInNoticeDialogProps): string {
    return props.chiefOfStaff.name ?? t().onboarding.cloudSignInNotice.chiefOfStaff;
}

function chiefOfStaffBanner(props: CloudSignInNoticeDialogProps): ReactNode {
    return props.chiefOfStaff.status === "unavailable" ? (
        <Banner
            tone="neutral"
            title={t().onboarding.cloudSignInNotice.chiefUnavailable({
                name: chiefOfStaffName(props),
            })}
        >
            {props.chiefOfStaff.reason}
        </Banner>
    ) : null;
}

function chiefOfStaffButton(
    props: CloudSignInNoticeDialogProps,
    label: string,
    variant: "primary" | "secondary",
): ReactNode {
    return (
        <Button
            disabled={props.chiefOfStaff.status === "unavailable"}
            loading={props.chiefOfStaff.status === "pending"}
            onClick={props.onChiefOfStaffAsk}
            variant={variant}
        >
            {label}
        </Button>
    );
}

function closeButton(
    props: CloudSignInNoticeDialogProps,
    label = t().common.action.close,
): ReactNode {
    return (
        <Button onClick={props.onClose} variant="ghost">
            {label}
        </Button>
    );
}

function present(props: CloudSignInNoticeDialogProps): Presentation {
    const view = props.view;
    const words = t().onboarding.cloudSignInNotice;
    switch (view.kind) {
        case "completing":
            return {
                body: paragraph(words.confirming),
                footer: closeButton(props),
                icon: "users",
                title: words.finishingTitle,
                tone: "default",
            };
        case "waiting":
            return view.error
                ? {
                      body: <Banner tone="danger">{view.error}</Banner>,
                      footer: (
                          <>
                              {closeButton(props)}
                              <Button onClick={props.onSignIn} variant="primary">
                                  {t().common.action.tryAgain}
                              </Button>
                          </>
                      ),
                      icon: "alert",
                      title: words.startFailedTitle,
                      tone: "danger",
                  }
                : {
                      body: paragraph(words.browserBody),
                      footer: closeButton(props),
                      icon: "open-external",
                      title: words.browserTitle,
                      tone: "default",
                  };
        case "signedIn":
            return signedIn(props, view);
        case "unmatched":
            return unmatched(props, view);
        case "failed": {
            const failure = failures()[view.reason];
            return {
                body: paragraph(failure.body),
                footer: (
                    <>
                        {failure.chiefOfStaff && props.chiefOfStaff.status !== "unavailable"
                            ? chiefOfStaffButton(
                                  props,
                                  words.ask({ name: chiefOfStaffName(props) }),
                                  "secondary",
                              )
                            : closeButton(props)}
                        <Button onClick={props.onSignIn} variant="primary">
                            {failure.retry}
                        </Button>
                    </>
                ),
                icon: "alert",
                title: failure.title,
                tone: "danger",
            };
        }
    }
}

function teamRows(props: CloudSignInNoticeDialogProps, teams: readonly CloudSignInNoticeTeam[]) {
    const ordered = [
        ...teams.filter((team) => team.connection === undefined),
        ...teams.filter((team) => team.connection !== undefined),
    ];
    const chief = props.chiefOfStaff;
    const words = t().onboarding.cloudSignInNotice;
    return (
        <ul
            aria-label={words.teams}
            className="cloud-sign-in-notice__teams"
            data-happy-desktop-ui="cloud-sign-in-notice-teams"
        >
            {ordered.map((team) => (
                <li
                    className="cloud-sign-in-notice__team"
                    data-happy-desktop-ui="cloud-sign-in-notice-team"
                    key={team.id}
                >
                    <span className="cloud-sign-in-notice__team-text">
                        <span className="cloud-sign-in-notice__team-name" title={team.name}>
                            {team.name}
                        </span>
                        <span
                            className="cloud-sign-in-notice__team-status"
                            data-status={team.connection === undefined ? "missing" : "added"}
                        >
                            {connectionWords(team)}
                        </span>
                    </span>
                    {team.connection ? (
                        <Button
                            aria-label={words.openNamed({ name: team.connection.label })}
                            onClick={() => props.onConnectionOpen(team.id)}
                            size="small"
                            variant="secondary"
                        >
                            {t().common.action.open}
                        </Button>
                    ) : (
                        <Button
                            aria-label={words.askToConnectNamed({
                                name: chiefOfStaffName(props),
                                team: team.name,
                            })}
                            disabled={chief.status === "unavailable"}
                            loading={chief.status === "pending" && chief.teamId === team.id}
                            onClick={() => props.onTeamConnect(team.id)}
                            size="small"
                            title={chief.status === "unavailable" ? chief.reason : undefined}
                            variant="primary"
                        >
                            {words.askToConnect({ name: chiefOfStaffName(props) })}
                        </Button>
                    )}
                </li>
            ))}
        </ul>
    );
}

function signedIn(
    props: CloudSignInNoticeDialogProps,
    view: Extract<CloudSignInNoticeView, { kind: "signedIn" }>,
): Presentation {
    const words = t().onboarding.cloudSignInNotice;
    const account = view.email ? words.signedInAs({ email: view.email }) : words.signedIn;
    const teams = view.teams;
    if (teams === undefined)
        return {
            body: paragraph(account),
            footer: closeButton(props),
            icon: "check-circle",
            title: words.signedInTitle,
            tone: "default",
        };
    if (teams.status === "loading")
        return {
            body: paragraph(words.checkingTeams({ account })),
            icon: "users",
            title: words.yourTeams,
            tone: "default",
        };
    if (teams.status === "error")
        return {
            body: (
                <>
                    <Banner tone="danger">{teams.message}</Banner>
                    {chiefOfStaffBanner(props)}
                </>
            ),
            footer: (
                <>
                    {closeButton(props)}
                    {props.chiefOfStaff.status === "unavailable" ? (
                        <Button onClick={props.onAccountSettingsOpen} variant="secondary">
                            {words.openAccountSettings}
                        </Button>
                    ) : (
                        chiefOfStaffButton(
                            props,
                            words.ask({ name: chiefOfStaffName(props) }),
                            "secondary",
                        )
                    )}
                </>
            ),
            icon: "alert",
            title: words.teamsFailedTitle,
            tone: "danger",
        };
    if (teams.teams.length === 0)
        return {
            body: (
                <>
                    {paragraph(words.noTeam({ account }))}
                    {accountSettingsNote(props)}
                </>
            ),
            icon: "users",
            title: words.yourTeams,
            tone: "default",
        };
    return {
        body: (
            <>
                {paragraph(account)}
                {teamRows(props, teams.teams)}
                {props.chiefOfStaff.status === "unavailable" &&
                teams.teams.some((team) => team.connection === undefined)
                    ? accountSettingsNote(props, props.chiefOfStaff.reason)
                    : null}
            </>
        ),
        icon: "users",
        title: words.yourTeams,
        tone: "default",
    };
}

/** A small way to account settings, inside the body rather than in a footer. */
function accountSettingsNote(props: CloudSignInNoticeDialogProps, reason?: string): ReactNode {
    return (
        <div
            className="cloud-sign-in-notice__note"
            data-happy-desktop-ui="cloud-sign-in-notice-note"
        >
            {reason ? <span className="cloud-sign-in-notice__note-text">{reason}</span> : null}
            <Button onClick={props.onAccountSettingsOpen} size="small" variant="ghost">
                {t().onboarding.cloudSignInNotice.openAccountSettings}
            </Button>
        </div>
    );
}

function unmatched(
    props: CloudSignInNoticeDialogProps,
    view: Extract<CloudSignInNoticeView, { kind: "unmatched" }>,
): Presentation {
    const account = view.account;
    const words = t().onboarding.cloudSignInNotice;
    const state =
        account.status === "signedIn"
            ? words.computerSignedInAs({ email: account.email })
            : account.status === "signingIn"
              ? words.stillOpen
              : account.status === "unavailable"
                ? words.agentNotReady
                : undefined;
    return {
        body: (
            <>
                {paragraph(words.unmatchedBody)}
                {state ? paragraph(state) : null}
            </>
        ),
        footer: (
            <>
                {closeButton(props)}
                {account.status === "signedIn" ? (
                    <Button onClick={props.onTeamsCheck} variant="primary">
                        {words.checkTeams}
                    </Button>
                ) : (
                    <Button
                        disabled={account.status === "unavailable"}
                        onClick={props.onSignIn}
                        variant="primary"
                    >
                        {words.signInAgain}
                    </Button>
                )}
            </>
        ),
        icon: "shield",
        title: words.unmatchedTitle,
        tone: "default",
    };
}
