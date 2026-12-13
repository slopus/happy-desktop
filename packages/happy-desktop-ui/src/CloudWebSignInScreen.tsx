import { Box } from "./Box";
import { Button } from "./Button";
import { CloudWebServerPage, type CloudWebServerPageDevice } from "./CloudWebServerPage";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";

export interface CloudWebSignInScreenProps {
    readonly appearance: ThemeMode;
    /** The server this page is, by its name. */
    readonly server: string;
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
    return (
        <CloudWebServerPage
            appearance={props.appearance}
            copy={
                waiting === undefined
                    ? `Sign in to ${props.server} with your Happy account.`
                    : `Sign in to ${props.server} to see it.`
            }
            device={props.device}
            onScreenPress={props.onScreenPress}
            onSignIn={props.onSignIn}
            server={props.server}
            title={
                waiting === undefined
                    ? "Sign in to see your team’s work"
                    : `${waiting} is waiting for you`
            }
        >
            {test ? (
                <Box className="happy-cloud-web-sign-in__test">
                    <TextField
                        aria-label="Login"
                        autoFocus
                        disabled={test.busy}
                        fullWidth
                        onSubmit={props.onTestSignIn}
                        onValueChange={props.onTestLoginChange}
                        placeholder="Login"
                        value={test.login}
                    />
                    <TextField
                        aria-label="Password"
                        autoComplete="off"
                        disabled={test.busy}
                        fullWidth
                        onSubmit={props.onTestSignIn}
                        onValueChange={props.onTestPasswordChange}
                        placeholder="Password"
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
                        Sign in with a test account
                    </Button>
                </Box>
            ) : null}
        </CloudWebServerPage>
    );
}
