import kirillFounder from "./assets/people/kirill-founder.jpg?inline";
import { Button } from "./Button";
import { CloudHandleField, type CloudHandleTone } from "./CloudHandleField";
import { LottieScene } from "./LottieScene";
import { SetupPage, type SetupPageCornerAction } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";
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
    /** Why the last reservation failed, said in the field's line as every Cloud step does. */
    readonly error?: string;
    /** The step before, in the bottom-left corner as on Create your server. */
    readonly back?: SetupPageCornerAction;
    /** Set by the Cloud sheet so its steps dissolve into each other. */
    readonly className?: string;
    readonly transitionKey?: string;
    readonly "data-testid"?: string;
    onHandleChange?(handle: string): void;
    onReserve?(): void;
    /** Opens Kirill's X and the Discord in the browser. */
    onExternalOpen?(url: string): void;
}

const FOUNDER_X = "https://x.com/bra1n_dump";
const DISCORD = "https://discord.gg/fX9WBAhyfD";

function availabilityLine(
    props: Pick<CloudWaitlistProps, "availability" | "handle" | "state" | "error">,
): { readonly text?: string; readonly tone?: CloudHandleTone } {
    const handle = `@${props.handle}`;
    if (props.state === "joined")
        return { text: `${handle} is reserved for you.`, tone: "positive" };
    if (props.error !== undefined) return { text: props.error, tone: "problem" };
    switch (props.availability) {
        case "idle":
            return {};
        case "checking":
            return { text: `Checking ${handle}…` };
        case "available":
            return { text: `${handle} is available`, tone: "positive" };
        case "taken":
            return { text: `${handle} is taken. Try another.`, tone: "problem" };
        case "reserved":
            return { text: `${handle} isn’t available. Try another.`, tone: "problem" };
        case "invalid":
            return { text: "Use 3–32 lowercase letters, digits or hyphens.", tone: "problem" };
        case "unreachable":
            return {
                text: `Couldn’t check ${handle}. Check your connection.`,
                tone: "problem",
            };
    }
}

/**
 * C-391 CloudWaitlist — Happy Cloud's "Reserve server handle", as the phones
 * draw it: an account on no server reserves its server's handle and joins the
 * waitlist. It is a Cloud step like Create your server, in the same
 * `SetupPage` frame with the same picture slot, words, handle field, line
 * under it, pinned action and corners; joining only greys the action and
 * locks the field, so nothing moves.
 */
export function CloudWaitlist(props: CloudWaitlistProps) {
    const joined = props.state === "joined";
    const line = availabilityLine(props);
    return (
        <SetupPage
            action={{
                busy: props.state === "reserving",
                disabled: joined || props.availability !== "available",
                label: joined ? "On the waitlist" : "Reserve and join waitlist",
                onSelect: () => props.onReserve?.(),
            }}
            art={<LottieScene name="tickets" replayLabel="Reserve server handle" size={96} />}
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            className={["happy-cloud-waitlist", props.className].filter(Boolean).join(" ")}
            copy="Happy Cloud is in beta, and I’m personally onboarding teams one at a time. Reserve your server’s handle now: it becomes your team’s address, and I’ll hold it for you until your turn."
            {...(props["data-testid"] ? { "data-testid": props["data-testid"] } : {})}
            {...(props.back ? { back: props.back } : {})}
            {...(props.email
                ? {
                      footnote: (
                          <>
                              I’ll email <strong>{props.email}</strong> when it’s your turn.
                          </>
                      ),
                  }
                : {})}
            placement="top"
            title="Reserve server handle"
            {...(props.transitionKey === undefined ? {} : { transitionKey: props.transitionKey })}
        >
            <div className="happy-cloud-connect__column">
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
                {/* Reserved, the handle is settled: greyed and out of reach,
                    not a field that only refuses to change. */}
                <CloudHandleField
                    disabled={props.state !== "open"}
                    {...(line.text === undefined ? {} : { hint: line.text })}
                    {...(line.tone ? { tone: line.tone } : {})}
                    onSubmit={() => props.onReserve?.()}
                    onValueChange={(value) => props.onHandleChange?.(value)}
                    value={props.handle}
                />
            </div>
        </SetupPage>
    );
}
