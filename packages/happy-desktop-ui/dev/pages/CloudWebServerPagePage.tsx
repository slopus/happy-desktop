import {
    CloudWebServerPage,
    type CloudWebServer,
    type CloudWebServerPageDevice,
} from "../../src/CloudWebServerPage";
import { CloudWebSignInScreen } from "../../src/CloudWebSignInScreen";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-400";

const PHONE = { width: 390, height: 844 } as const;
const COMPUTER = { width: 1100, height: 760 } as const;
const noop = () => undefined;
const pictureUrl = new URL("../assets/cloud-web-server-picture.webp", import.meta.url).href;
/** A server with a picture, and one without, which wears its name's letter. */
const PICTURED: CloudWebServer = { name: "Core Labs", imageUrl: pictureUrl };
const LETTERED: CloudWebServer = { name: "Northwind" };

const SPECIMENS: readonly {
    readonly slug: string;
    readonly label: string;
    readonly device: CloudWebServerPageDevice;
    readonly appearance: "light" | "dark";
    readonly page: "link" | "signIn";
}[] = [
    {
        slug: "phone-link-light",
        label: "Shared link on an iPhone, light",
        device: "ios",
        appearance: "light",
        page: "link",
    },
    {
        slug: "phone-link-dark",
        label: "Shared link on an Android phone, dark",
        device: "android",
        appearance: "dark",
        page: "link",
    },
    {
        slug: "computer-link-light",
        label: "Shared link on a computer, light",
        device: "computer",
        appearance: "light",
        page: "link",
    },
    {
        slug: "computer-link-dark",
        label: "Shared link on a computer, dark",
        device: "computer",
        appearance: "dark",
        page: "link",
    },
    {
        slug: "computer-sign-in-light",
        label: "Sign in after a shared link, light",
        device: "computer",
        appearance: "light",
        page: "signIn",
    },
    {
        slug: "computer-sign-in-dark",
        label: "Sign in, dark",
        device: "computer",
        appearance: "dark",
        page: "signIn",
    },
];

export function CloudWebServerPagePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A Happy Cloud server's web address for a browser that cannot show its work: signed out, or a phone."
            title="Cloud web server page"
        >
            {SPECIMENS.map((specimen, index) => (
                <FullScreenSpecimen
                    detail="onboarding sky · IBM Plex Sans · 72px server picture or letter · 420px card · 50px pill buttons"
                    key={specimen.slug}
                    label={specimen.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={specimen.slug}
                    window={specimen.device === "computer" ? COMPUTER : PHONE}
                >
                    <ThemeScope mode={specimen.appearance}>
                        {specimen.page === "link" ? (
                            <CloudWebServerPage
                                appearance={specimen.appearance}
                                copy={
                                    specimen.device === "computer"
                                        ? "Open it in the Happy app, or sign in to see it here."
                                        : "Open it in the Happy app."
                                }
                                device={specimen.device}
                                onSignIn={noop}
                                openHref="happy://4f2c9a7e-1b3d-4e8f-9a6c-2d7b5e1f0c83/agents/x1"
                                server={PICTURED}
                                title="Someone shared an agent with you"
                            />
                        ) : (
                            <CloudWebSignInScreen
                                appearance={specimen.appearance}
                                device={specimen.device}
                                onScreenPress={noop}
                                onSignIn={noop}
                                onTestLoginChange={noop}
                                onTestPasswordChange={noop}
                                onTestSignIn={noop}
                                server={LETTERED}
                                {...(specimen.appearance === "light"
                                    ? { waiting: "an artifact" }
                                    : {})}
                            />
                        )}
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
