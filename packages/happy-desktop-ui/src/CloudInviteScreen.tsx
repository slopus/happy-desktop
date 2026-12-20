import { formatDate, t } from "happy-desktop-i18n";
import type {
    HappyCloudInviteClosedCode,
    HappyCloudInvitePreview,
    HappyCloudInviteSnapshot,
} from "happy-desktop-state";
import { Avatar } from "./Avatar";
import { messageParts } from "./messageParts";
import { SetupRestartContext } from "./SetupRestart";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export interface CloudInviteScreenProps {
    readonly appearance: ThemeMode;
    /**
     * Where the invitation stands; the screen draws nothing of its own accord.
     * A `leaving` one is already over: the screen shows what it showed and
     * sinks away.
     */
    readonly view: HappyCloudInviteSnapshot;
    /** Join, for a signed-in account. */
    onJoin(): void;
    /** Sign in to join: the account's sign-in, then the join without another press. */
    onSignIn(): void;
    /** Cancel while the sign-in is open. */
    onSignInCancel(): void;
    /** Sign in with another email, after the invitation turned out to be for one. */
    onAccountSwitch(): void;
    /** Try again, after Happy Cloud could not be reached. */
    onRetry(): void;
    /** Open the server an already accepted invitation was for. */
    onServerOpen(): void;
    /**
     * Not now, Cancel, Done and Esc: the invitation is left, at that moment.
     * The owner answers by turning `view` to `leaving`, which sinks the screen.
     */
    onClose(): void;
    /**
     * The screen of the invitation numbered `invitation` has finished sinking
     * away. The number is the one its `leaving` view carried, so an owner that
     * shows another invitation by then is not told this one's screen is gone.
     */
    onLeft(invitation: number): void;
}

/** What a refused invitation is called, by Happy Cloud's reason. */
function closedTitle(code: HappyCloudInviteClosedCode): string {
    return t().onboarding.cloudInvite[code];
}

/** The day an invitation stops working, the way the person's own calendar writes it. */
function expiryFormat(expiresAt: string): string | undefined {
    const at = new Date(expiresAt);
    if (Number.isNaN(at.getTime())) return undefined;
    return formatDate(at, { dateStyle: "long" });
}

/** The server an invitation is to, in the square a setup page keeps for its picture. */
function CloudInviteServerArt(props: { readonly server: HappyCloudInvitePreview["server"] }) {
    const { server } = props;
    return (
        <Avatar
            className="happy-cloud-invite__server"
            data-happy-desktop-ui="cloud-invite-server"
            {...(server.image === undefined ? {} : { imageUrl: server.image })}
            initials={(server.displayName ?? server.name).slice(0, 1).toUpperCase()}
            // Without a picture, the placeholder the server wears in the rail.
            placeholderSeed={server.name}
            size="lg"
            style={{ width: 72, height: 72, borderRadius: 18 }}
            type="agent"
        />
    );
}

/**
 * Who invited, until when, and a last line for how signing in is going: three
 * lines under the invitation's words, each kept whether or not it is written.
 */
function CloudInviteFacts(props: {
    readonly invite: HappyCloudInvitePreview;
    readonly note?: { readonly label: string; readonly attention?: true };
}) {
    const { inviter } = props.invite;
    const words = t().onboarding.cloudInvite;
    const expires = expiryFormat(props.invite.expiresAt);
    // The name keeps its own span, which a long name ellipsizes; the words around it are the sentence's.
    const [invitedBefore = "", invitedAfter = ""] = words
        .invitedYou({ name: "\u0000" })
        .split("\u0000")
        .map((piece) => piece.trim());
    return (
        <div className="happy-cloud-invite__facts" data-happy-desktop-ui="cloud-invite-facts">
            <span
                className="happy-cloud-invite__inviter"
                data-happy-desktop-ui="cloud-invite-inviter"
            >
                {inviter?.name === undefined ? null : (
                    <>
                        <Avatar
                            {...(inviter.image === undefined ? {} : { imageUrl: inviter.image })}
                            initials={inviter.name.slice(0, 1).toUpperCase()}
                            size="xs"
                        />
                        <span className="happy-cloud-invite__inviter-name">
                            {invitedBefore ? <span>{invitedBefore}</span> : null}
                            <span>{inviter.name}</span>
                            <span>{invitedAfter}</span>
                        </span>
                    </>
                )}
            </span>
            <span className="happy-cloud-invite__expiry">
                {expires === undefined ? null : words.expires({ date: expires })}
            </span>
            <p
                className="happy-cloud-invite__note"
                data-tone={props.note?.attention ? "attention" : undefined}
                role="status"
            >
                {props.note?.label}
            </p>
        </div>
    );
}

/**
 * C-358 CloudInviteScreen — an invitation to a Happy Cloud server, opened
 * from its link, full window on the onboarding sky like the screen that adds
 * a server. It shows what the invitation is to before anything is asked of
 * the person: the server, who invited them and until when. One
 * press joins, or signs in and then joins; nothing is accepted without it.
 *
 * Every state is one `SetupPage` on the scene line, so the title holds one
 * height from the invitation through signing in, joining, and whatever Happy
 * Cloud answers. A state that is still this invitation keeps the server's
 * picture and words and only runs its button; a refusal or a failure says so
 * in the same place with one way out.
 *
 * Esc returns to the app from every state but joining and opening the server.
 * Leaving is the owner's to do, at once: `onClose` is called on the press, and
 * the screen holds no "closing" of its own that could outlive the invitation
 * it belonged to. It rises when it opens and sinks once its view is `leaving`,
 * then says which invitation's screen has gone.
 */
export function CloudInviteScreen(props: CloudInviteScreenProps) {
    const leaving = props.view.kind === "leaving" ? props.view : undefined;
    const view = leaving ? leaving.view : props.view;
    const dismiss = props.onClose;
    const closable = view.kind !== "joining" && !(view.kind === "closed" && view.opening === true);
    const words = t().onboarding.cloudInvite;
    const frame = {
        backdrop: { appearance: props.appearance, kind: "sky" },
        className: "happy-cloud-connect happy-cloud-invite",
        "data-testid": "cloud-invite",
    } as const satisfies Partial<SetupPageProps>;
    const leave = { label: words.notNow, onSelect: dismiss } as const;
    /** The invitation itself: its words stay while its button changes or runs. */
    const invitation = (
        invite: HappyCloudInvitePreview,
        rest: Pick<SetupPageProps, "action" | "secondary"> & {
            readonly note?: { readonly label: string; readonly attention?: true };
        },
    ) => (
        <SetupPage
            {...frame}
            {...(rest.action ? { action: rest.action } : {})}
            {...(rest.secondary ? { secondary: rest.secondary } : {})}
            art={<CloudInviteServerArt server={invite.server} />}
            copy={`@${invite.server.name}`}
            title={words.join({ server: invite.server.displayName ?? invite.server.name })}
            transitionKey="invitation"
        >
            <CloudInviteFacts invite={invite} {...(rest.note ? { note: rest.note } : {})} />
        </SetupPage>
    );
    // An invitation is left with its own Not now, never by starting setup over.
    return (
        <SetupRestartContext value={undefined}>
            <div
                className="happy-cloud-connect__window happy-cloud-invite__window"
                data-appearance={props.appearance}
                data-backdrop="sky"
                data-closing={leaving ? "" : undefined}
                data-happy-desktop-ui="cloud-invite-screen"
                onAnimationEnd={(event) => {
                    // Only the sheet's own motion; the pages inside dissolve too.
                    // The sinking that ended is this render's invitation's: when
                    // another has taken the screen it is rising, not leaving.
                    if (leaving && event.target === event.currentTarget)
                        props.onLeft(leaving.invitation);
                }}
                // Esc leaves wherever focus is: a waiting state has nothing
                // focused inside the screen to hear the key.
                ref={(element) => {
                    if (!element) return;
                    const document = element.ownerDocument;
                    const keyDown = (event: KeyboardEvent) => {
                        if (event.key !== "Escape" || event.defaultPrevented) return;
                        // A screen on its way out has given the key back.
                        if (leaving) return;
                        // Above the screen that adds a server: the key is this one's.
                        event.preventDefault();
                        if (closable) dismiss();
                    };
                    document.addEventListener("keydown", keyDown, true);
                    return () => document.removeEventListener("keydown", keyDown, true);
                }}
                role="dialog"
                aria-modal="true"
                aria-label={words.label}
            >
                {(() => {
                    switch (view.kind) {
                        case "loading":
                            return (
                                <SetupPage
                                    {...frame}
                                    scene="tickets"
                                    secondary={{
                                        label: t().common.action.cancel,
                                        onSelect: dismiss,
                                    }}
                                    status={{ busy: true, label: words.asking }}
                                    title={words.opening}
                                    transitionKey="loading"
                                />
                            );
                        case "offered":
                            return invitation(view.invite, {
                                action: view.signedIn
                                    ? {
                                          autoFocus: true,
                                          label: words.joinAction,
                                          onSelect: props.onJoin,
                                      }
                                    : {
                                          autoFocus: true,
                                          label: words.signInToJoin,
                                          onSelect: props.onSignIn,
                                      },
                                secondary: leave,
                                ...(view.error
                                    ? { note: { label: view.error, attention: true as const } }
                                    : {}),
                            });
                        case "signingIn":
                            return invitation(view.invite, {
                                action: {
                                    busy: true,
                                    label: words.signInToJoin,
                                    onSelect: props.onSignIn,
                                },
                                secondary: {
                                    label: t().common.action.cancel,
                                    onSelect: props.onSignInCancel,
                                },
                                note: { label: words.signInBrowser },
                            });
                        case "joining":
                            return invitation(view.invite, {
                                action: {
                                    busy: true,
                                    label: words.joinAction,
                                    onSelect: props.onJoin,
                                },
                            });
                        case "mismatch":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: words.otherEmail,
                                        onSelect: props.onAccountSwitch,
                                    }}
                                    art={<CloudInviteServerArt server={view.invite.server} />}
                                    copy={messageParts(words.sentTo, {
                                        email: (
                                            <strong className="happy-cloud-connect__email">
                                                {view.emailHint}
                                            </strong>
                                        ),
                                    })}
                                    secondary={leave}
                                    title={words.mismatchTitle}
                                    transitionKey="mismatch"
                                />
                            );
                        case "closed":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={
                                        view.server
                                            ? {
                                                  autoFocus: true,
                                                  label: words.open({
                                                      server: view.server.displayName,
                                                  }),
                                                  onSelect: props.onServerOpen,
                                                  ...(view.opening ? { busy: true } : {}),
                                              }
                                            : {
                                                  autoFocus: true,
                                                  label: t().common.action.done,
                                                  onSelect: dismiss,
                                              }
                                    }
                                    // Its server can be opened, or left for later.
                                    {...(view.server && !view.opening ? { secondary: leave } : {})}
                                    copy={view.detail}
                                    scene="tickets"
                                    title={closedTitle(view.code)}
                                    transitionKey={`closed-${view.code}`}
                                />
                            );
                        case "failed":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: t().common.action.tryAgain,
                                        onSelect: props.onRetry,
                                    }}
                                    copy={view.message}
                                    scene="snail"
                                    secondary={leave}
                                    title={words.failedTitle}
                                    transitionKey="failed"
                                />
                            );
                        case "unavailable":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: t().common.action.done,
                                        onSelect: dismiss,
                                    }}
                                    copy={words.unavailableCopy}
                                    scene="tickets"
                                    title={words.unavailableTitle}
                                    transitionKey="unavailable"
                                />
                            );
                    }
                })()}
            </div>
        </SetupRestartContext>
    );
}
