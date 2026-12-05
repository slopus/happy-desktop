import kirillFounder from "./assets/people/kirill-founder.jpg?inline";
import { Button } from "./Button";
import { LottieScene } from "./LottieScene";
import { OnboardingSky } from "./OnboardingSky";
import { ScrollArea } from "./Scrollbar";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";
import { WindowDragRegion } from "./TitleBar";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** What the accounts service said about the handle being reserved. */
export type CloudWaitlistAvailability =
    | "idle"
    | "checking"
    | "available"
    | "taken"
    | "reserved"
    | "invalid"
    | "unreachable";

export interface CloudWaitlistProps {
    readonly appearance: ThemeMode;
    /** The handle typed, without its `@`. */
    readonly handle: string;
    readonly availability: CloudWaitlistAvailability;
    /** `reserving` while the server is being made; `joined` once it waits its turn. */
    readonly state: "open" | "reserving" | "joined";
    /** The account's address, where the email saying it is their turn goes. */
    readonly email?: string;
    /** Why the last reservation failed, shown in a notice at the window's foot. */
    readonly error?: string;
    readonly "data-testid"?: string;
    onHandleChange?(handle: string): void;
    onReserve?(): void;
    /** Opens Kirill's X and the Discord in the browser. */
    onExternalOpen?(url: string): void;
}

const FOUNDER_X = "https://x.com/bra1n_dump";
const DISCORD = "https://discord.gg/fX9WBAhyfD";

function availabilityLine(
    props: Pick<CloudWaitlistProps, "availability" | "handle" | "state">,
): string | undefined {
    const handle = `@${props.handle}`;
    if (props.state === "joined") return `${handle} is reserved for you.`;
    switch (props.availability) {
        case "idle":
            return undefined;
        case "checking":
            return `Checking ${handle}…`;
        case "available":
            return `${handle} is available`;
        case "taken":
            return `${handle} is taken. Try another.`;
        case "reserved":
            return `${handle} isn’t available. Try another.`;
        case "invalid":
            return "Use 3–32 lowercase letters, digits or hyphens.";
        case "unreachable":
            return `Couldn’t check ${handle}. Check your connection.`;
    }
}

function availabilityTone(
    props: Pick<CloudWaitlistProps, "availability" | "state">,
): "available" | "problem" | "quiet" {
    if (props.state === "joined" || props.availability === "available") return "available";
    if (props.availability === "checking" || props.availability === "idle") return "quiet";
    return "problem";
}

/**
 * C-391 CloudWaitlist — Happy Cloud's "Reserve server handle", as the phones
 * draw it: an account on no server reserves its server's handle and joins the
 * waitlist, on the onboarding sky in one left-aligned column of prose. The
 * handle field is the create step's, its `@` fixed outside the value. The
 * availability line and the email line keep their room whether or not they
 * say anything, and joining only greys the button and locks the field, so
 * nothing moves. A failed reservation is a notice at the window's foot.
 */
export function CloudWaitlist(props: CloudWaitlistProps) {
    const joined = props.state === "joined";
    const reserving = props.state === "reserving";
    const line = availabilityLine(props);
    return (
        <div
            className="happy-cloud-waitlist"
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-waitlist"
            data-state={props.state}
            data-testid={props["data-testid"]}
        >
            <OnboardingSky appearance={props.appearance} />
            <WindowDragRegion />
            <ScrollArea
                axes="both"
                className="happy-cloud-waitlist__scroll"
                viewportClassName="happy-cloud-waitlist__viewport"
            >
                <div className="happy-cloud-waitlist__column">
                    <span className="happy-cloud-waitlist__scene">
                        <LottieScene name="tickets" replayLabel="Reserve server handle" size={96} />
                    </span>
                    <h1 className="happy-cloud-waitlist__title">Reserve server handle</h1>
                    <p className="happy-cloud-waitlist__body">
                        Happy Cloud is in beta, and I’m personally onboarding teams one at a time.
                        Reserve your server’s handle now: it becomes your team’s address, and I’ll
                        hold it for you until your turn.
                    </p>
                    <div className="happy-cloud-waitlist__founder">
                        <img
                            alt=""
                            className="happy-cloud-waitlist__founder-face"
                            draggable={false}
                            src={kirillFounder}
                        />
                        <span className="happy-cloud-waitlist__founder-name">
                            Kirill, Happy co-founder
                        </span>
                        <Button
                            aria-label="Kirill on X"
                            className="happy-cloud-waitlist__founder-link"
                            iconOnly
                            onClick={() => props.onExternalOpen?.(FOUNDER_X)}
                            size="small"
                            variant="ghost"
                        >
                            <Ionicon name="logo-x" size={14} />
                        </Button>
                        <Button
                            aria-label="Happy on Discord"
                            className="happy-cloud-waitlist__founder-link"
                            iconOnly
                            onClick={() => props.onExternalOpen?.(DISCORD)}
                            size="small"
                            variant="ghost"
                        >
                            <Ionicon name="logo-discord" size={15} />
                        </Button>
                    </div>
                    <div className="happy-cloud-waitlist__form">
                        <TextField
                            aria-label="Server handle"
                            className="happy-cloud-connect__handle"
                            disabled={reserving}
                            fullWidth
                            leadingText="@"
                            onSubmit={props.onReserve}
                            onValueChange={(value) => props.onHandleChange?.(value)}
                            placeholder="acme"
                            readOnly={joined}
                            size="large"
                            value={props.handle}
                        />
                        <p
                            className="happy-cloud-waitlist__availability"
                            data-tone={availabilityTone(props)}
                            role="status"
                        >
                            {line}
                        </p>
                        <Button
                            className="happy-cloud-waitlist__reserve"
                            disabled={joined || props.availability !== "available"}
                            fullWidth
                            loading={reserving}
                            onClick={props.onReserve}
                            size="large"
                        >
                            {joined ? "On the waitlist" : "Reserve and join waitlist"}
                        </Button>
                        <p className="happy-cloud-waitlist__email">
                            {props.email ? (
                                <>
                                    I’ll email <strong>{props.email}</strong> when it’s your turn.
                                </>
                            ) : null}
                        </p>
                    </div>
                </div>
            </ScrollArea>
            {props.error ? (
                <div className="happy-cloud-waitlist__notice" role="alert">
                    {props.error}
                </div>
            ) : null}
        </div>
    );
}
