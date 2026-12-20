import { t } from "happy-desktop-i18n";
import { useRef, useState, type ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Box } from "./Box";
import { messageParts } from "./messageParts";
import { OnboardingSky } from "./OnboardingSky";
import type { ThemeMode } from "./ThemeScope";

const appStoreBadgeUrl = new URL("./assets/stores/app-store.svg", import.meta.url).href;
const googlePlayBadgeUrl = new URL("./assets/stores/google-play.svg", import.meta.url).href;

/** Where a phone gets Happy: fixed addresses, which learn nothing from the link. */
function stores() {
    const words = t().onboarding.cloudWeb;
    return {
        ios: {
            href: "https://apps.apple.com/us/app/happy-claude-code-client/id6748571505",
            badge: appStoreBadgeUrl,
            label: words.appStore,
        },
        android: {
            href: "https://play.google.com/store/apps/details?id=com.ex3ndr.happy",
            badge: googlePlayBadgeUrl,
            label: words.googlePlay,
        },
    } as const;
}

/** Where a computer gets Happy. */
const GET_HAPPY_HREF = "https://link.happy.engineering/download";

/** How long to wait for the app to take focus before saying it may not be installed. */
const OPEN_TIMEOUT_MS = 2500;

export type CloudWebServerPageDevice = "ios" | "android" | "computer";

/** A Happy Cloud server as its own health shows it to anyone: its name and picture. */
export interface CloudWebServer {
    /** Its display name, never its address's handle. */
    readonly name: string;
    /** Its picture; without one it wears its name's letter. */
    readonly imageUrl?: string;
    /** Its address's handle, shown as `@handle` under the name. */
    readonly handle?: string;
}

/** Someone the page names, with their picture: who sent an invitation. */
export interface CloudWebPerson {
    readonly name: string;
    readonly imageUrl?: string;
}

export interface CloudWebServerPageProps {
    readonly appearance: ThemeMode;
    /**
     * The Happy Cloud server, shown big with its picture; until it is known
     * its place stays empty, so nothing moves when it arrives.
     */
    readonly server?: CloudWebServer;
    /** The one sentence the page is: "Someone shared a task with you". */
    readonly title: string;
    /** What to do about it, in a line. */
    readonly copy: string;
    /** A quiet line under it, such as when an invitation expires. */
    readonly detail?: string;
    readonly device: CloudWebServerPageDevice;
    /** Who sent what the page is about, over its sentence: "Ada Lovelace invited you". */
    readonly inviter?: CloudWebPerson;
    /** The app's own link to what was shared: Open in Happy, the main button. */
    readonly openHref?: string;
    /** Signing in here: the main button without `openHref`, else the second, on computers only. */
    readonly onSignIn?: () => void;
    /** Sign in is the main button, before Open in Happy. */
    readonly signInFirst?: boolean;
    /** Join, for a signed-in visitor: the main button, before Open in Happy. */
    readonly onJoin?: () => void;
    /** Joining is under way: Join waits and takes no press. */
    readonly joining?: boolean;
    /** A line under the buttons on how things went, in the attention colour when it needs it. */
    readonly note?: { readonly text: string; readonly attention?: boolean };
    /** A press anywhere but a control. */
    readonly onScreenPress?: () => void;
    /** Anything under the buttons, such as a test sign-in. */
    readonly children?: ReactNode;
}

/**
 * C-400 CloudWebServerPage — a Happy Cloud server's web address, for a
 * browser that cannot show its work: signed out, or a phone, which has no web
 * app. link.happy.page's sky and typeface, the server's picture and name big,
 * one sentence of what is here, one line of what to do, and the buttons:
 * Open in Happy when a link was shared, Sign in on a computer, and the
 * store's badge on a phone. It says nothing technical: no IDs, no paths.
 */
export function CloudWebServerPage(props: CloudWebServerPageProps) {
    const [hint, setHint] = useState(false);
    const waiting = useRef<number | undefined>(undefined);
    const server = props.server;
    const phone = props.device !== "computer";
    const store = props.device === "computer" ? undefined : stores()[props.device];
    const words = t().onboarding.cloudWeb;
    // On a phone a shared link opens in the app, which has its own sign-in.
    const signIn = phone && props.openHref !== undefined ? undefined : props.onSignIn;
    const watchForApp = () => {
        setHint(false);
        if (waiting.current !== undefined) window.clearTimeout(waiting.current);
        let left = false;
        const leave = () => {
            left = true;
        };
        window.addEventListener("blur", leave, { once: true });
        document.addEventListener("visibilitychange", leave, { once: true });
        waiting.current = window.setTimeout(() => {
            waiting.current = undefined;
            window.removeEventListener("blur", leave);
            document.removeEventListener("visibilitychange", leave);
            if (!left) setHint(true);
        }, OPEN_TIMEOUT_MS);
    };
    // Join or Sign in leads when it is what the page is for; Open in Happy follows.
    const join = phone ? undefined : props.onJoin;
    // The name keeps its own span, which a long name ellipsizes; the words around it are the sentence's.
    const [invitedBefore = "", invitedAfter = ""] = t()
        .onboarding.cloudInvite.invitedYou({ name: "\u0000" })
        .split("\u0000")
        .map((piece) => piece.trim());
    const appSecond = join !== undefined || (signIn !== undefined && props.signInFirst === true);
    const open =
        props.openHref === undefined ? null : (
            <a
                className="happy-cloud-web-page__button"
                data-variant={appSecond ? "quiet" : "primary"}
                href={props.openHref}
                onClick={watchForApp}
                rel="noreferrer"
            >
                {words.openInHappy}
            </a>
        );
    return (
        <Box
            className="happy-cloud-web-page"
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-web-server-page"
            onClick={(event) => {
                if (!(event.target as Element).closest("a, button, input")) props.onScreenPress?.();
            }}
        >
            <OnboardingSky appearance={props.appearance} className="happy-cloud-web-page__sky" />
            <main className="happy-cloud-web-page__stage">
                <Avatar
                    aria-hidden={server === undefined ? true : undefined}
                    className="happy-cloud-web-page__server-art"
                    data-pending={server === undefined ? "" : undefined}
                    initials={server?.name.slice(0, 1).toUpperCase() ?? ""}
                    size="lg"
                    type="agent"
                    {...(server?.imageUrl === undefined ? {} : { imageUrl: server.imageUrl })}
                />
                <p
                    className="happy-cloud-web-page__server"
                    data-pending={server === undefined ? "" : undefined}
                >
                    {server?.name ?? "\u00a0"}
                </p>
                {server?.handle === undefined ? null : (
                    <p className="happy-cloud-web-page__handle">@{server.handle}</p>
                )}
                <section
                    className="happy-cloud-web-page__card"
                    data-happy-desktop-ui="cloud-web-server-card"
                >
                    {props.inviter === undefined ? null : (
                        <p className="happy-cloud-web-page__inviter">
                            <Avatar
                                initials={props.inviter.name.slice(0, 1).toUpperCase()}
                                size="sm"
                                {...(props.inviter.imageUrl === undefined
                                    ? {}
                                    : { imageUrl: props.inviter.imageUrl })}
                            />
                            {invitedBefore ? <span>{invitedBefore}</span> : null}
                            <span className="happy-cloud-web-page__inviter-name">
                                {props.inviter.name}
                            </span>
                            <span>{invitedAfter}</span>
                        </p>
                    )}
                    <h1 className="happy-cloud-web-page__title">{props.title}</h1>
                    <p className="happy-cloud-web-page__copy">{props.copy}</p>
                    {props.detail === undefined ? null : (
                        <p className="happy-cloud-web-page__detail">{props.detail}</p>
                    )}
                    <div className="happy-cloud-web-page__actions">
                        {join ? (
                            <button
                                className="happy-cloud-web-page__button"
                                data-variant="primary"
                                disabled={props.joining}
                                onClick={join}
                                type="button"
                            >
                                {props.joining ? words.joining : words.join}
                            </button>
                        ) : null}
                        {appSecond ? null : open}
                        {signIn && !join ? (
                            <button
                                className="happy-cloud-web-page__button"
                                data-variant={open === null || appSecond ? "primary" : "quiet"}
                                onClick={signIn}
                                type="button"
                            >
                                {t().common.action.signIn}
                            </button>
                        ) : null}
                        {appSecond ? open : null}
                    </div>
                    {store && props.openHref !== undefined ? (
                        <div className="happy-cloud-web-page__store">
                            <p className="happy-cloud-web-page__note">{words.noHappyYet}</p>
                            <a
                                className="happy-cloud-web-page__badge"
                                href={store.href}
                                rel="noreferrer"
                            >
                                <img alt={store.label} height={60} src={store.badge} width={200} />
                            </a>
                        </div>
                    ) : null}
                    {props.note === undefined ? null : (
                        <p
                            className="happy-cloud-web-page__note"
                            data-tone={props.note.attention ? "attention" : undefined}
                            role="status"
                        >
                            {props.note.text}
                        </p>
                    )}
                    {hint && !phone ? (
                        <p className="happy-cloud-web-page__note">
                            {messageParts(words.nothingHappened, {
                                link: (
                                    <a href={GET_HAPPY_HREF} rel="noreferrer">
                                        {words.getHappy}
                                    </a>
                                ),
                            })}
                        </p>
                    ) : null}
                    {props.children}
                </section>
            </main>
        </Box>
    );
}
