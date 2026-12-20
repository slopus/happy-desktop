import { t } from "happy-desktop-i18n";
import { Box } from "./Box";
import { Button } from "./Button";
import {
    CloudWebServerPage,
    type CloudWebServer,
    type CloudWebServerPageDevice,
} from "./CloudWebServerPage";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";

export interface CloudWebSignInScreenProps {
    readonly appearance: ThemeMode;
    /** The server this page is, once its health said; its name is never the handle. */
    readonly server?: CloudWebServer;
    readonly device: CloudWebServerPageDevice;
    /**
     * What a shared link that brought the reader here names, with its
     * article ("a task"): then the page says it is waiting for them.
     */
    readonly waiting?: string;
    /**
     * Test-account sign-in, revealed by pressing the screen ten times in a
     * row, as on the desktop's Happy Cloud welcome. Absent, nothing of it is
     * drawn or announced.
     */
    readonly testSignIn?: {
        readonly login: string;
        readonly password: string;
        readonly busy?: boolean;
        readonly error?: string;
    };
    onSignIn(): void;
    /** A press anywhere but a control; ten in a row reveal the test sign-in. */
    onScreenPress(): void;
    onTestLoginChange(login: string): void;
    onTestPasswordChange(password: string): void;
    onTestSignIn(): void;
}

/**
 * The whole page of the Happy Cloud web app while it has no sign-in: on a
 * first visit, or once a sign-in ended and the page's data was erased.
 */
export function CloudWebSignInScreen(props: CloudWebSignInScreenProps) {
    const test = props.testSignIn;
    // A shared link that brought the reader here says what waits behind the sign-in.
    const waiting =
        props.waiting === undefined
            ? undefined
            : `${props.waiting.slice(0, 1).toUpperCase()}${props.waiting.slice(1)}`;
    const words = t().onboarding.cloudWeb;
    return (
        <CloudWebServerPage
            appearance={props.appearance}
            copy={
                props.server === undefined
                    ? waiting === undefined
                        ? words.signInCopy
                        : words.signInToSee
                    : waiting === undefined
                      ? words.signInToServer({ server: props.server.name })
                      : words.signInToServerToSee({ server: props.server.name })
            }
            device={props.device}
            onScreenPress={props.onScreenPress}
            onSignIn={props.onSignIn}
            {...(props.server === undefined ? {} : { server: props.server })}
            title={waiting === undefined ? words.signInTitle : words.waitingTitle({ waiting })}
        >
            {test ? (
                <Box className="happy-cloud-web-sign-in__test">
                    <TextField
                        aria-label={words.login}
                        autoFocus
                        disabled={test.busy}
                        fullWidth
                        onSubmit={props.onTestSignIn}
                        onValueChange={props.onTestLoginChange}
                        placeholder={words.login}
                        value={test.login}
                    />
                    <TextField
                        aria-label={words.password}
                        autoComplete="off"
                        disabled={test.busy}
                        fullWidth
                        onSubmit={props.onTestSignIn}
                        onValueChange={props.onTestPasswordChange}
                        placeholder={words.password}
                        type="password"
                        value={test.password}
                    />
                    <p
                        className="happy-cloud-web-sign-in__error"
                        data-tone={test.error ? "attention" : undefined}
                        role="status"
                    >
                        {test.error}
                    </p>
                    <Button
                        disabled={test.login.trim() === "" || test.password === ""}
                        fullWidth
                        loading={test.busy}
                        onClick={props.onTestSignIn}
                        variant="secondary"
                    >
                        {words.testAccount}
                    </Button>
                </Box>
            ) : null}
        </CloudWebServerPage>
    );
}
