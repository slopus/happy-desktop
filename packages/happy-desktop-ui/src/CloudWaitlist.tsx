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
    /**
     * Joined, the way on to Happy on this computer meanwhile: its setup, or,
     * once `setUp`, local Happy itself. Absent, joined offers nothing to press.
     */
    readonly local?: { readonly setUp: boolean; onOpen(): void };
    /** Joined, "Use another account" under the action, where this stands in for the account's servers. */
    onAccountSwitch?(): void;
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
    // Reserved, the check in the field says it; the line keeps its room.
    if (props.state === "joined") return {};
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
 * under it, pinned action and corners. Joining changes the words where they
 * stand: the field locks with a check in it, its line goes quiet but keeps
 * its room, and the action turns to Happy on this computer, so nothing moves.
 */
export function CloudWaitlist(props: CloudWaitlistProps) {
    const joined = props.state === "joined";
    const line = availabilityLine(props);
    const handle = `@${props.handle}`;
    const local = joined ? props.local : undefined;
    return (
        <SetupPage
            {...(local
                ? {
                      action: {
                          label: local.setUp ? "Open local Happy" : "Pair my computer",
                          onSelect: () => local.onOpen(),
                      },
                  }
                : joined
                  ? {}
                  : {
                        action: {
                            busy: props.state === "reserving",
                            disabled: props.availability !== "available",
                            label: "Reserve and join waitlist",
                            onSelect: () => props.onReserve?.(),
                        },
                    })}
            // Its line is held from the first frame, so it arrives over the
            // action without moving it.
            actionLead={
                local
                    ? local.setUp
                        ? "You already have local Happy set up."
                        : "Cloud is great, but local Happy ain’t bad either!"
                    : null
            }
            art={<LottieScene name="tickets" replayLabel="Reserve server handle" size={96} />}
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            className={["happy-cloud-waitlist", props.className].filter(Boolean).join(" ")}
            copy={
                joined ? (
                    <>
                        Happy Cloud is in beta, and I’m personally onboarding teams one at a time.
                        I’ll hold {handle} for you until it’s your turn.{" "}
                        {props.email ? (
                            <>
                                When it is, I’ll email you at{" "}
                                <strong className="happy-cloud-connect__email">
                                    {props.email}
                                </strong>
                                .
                            </>
                        ) : (
                            "When it is, I’ll email you."
                        )}
                    </>
                ) : (
                    "Happy Cloud is in beta, and I’m personally onboarding teams one at a time. Reserve your server’s handle now: it becomes your team’s address, and I’ll hold it for you until your turn."
                )
            }
            {...(props["data-testid"] ? { "data-testid": props["data-testid"] } : {})}
            {...(props.back ? { back: props.back } : {})}
            {...(joined && props.onAccountSwitch
                ? {
                      secondary: {
                          label: "Use another account",
                          onSelect: () => props.onAccountSwitch?.(),
                      },
                  }
                : {})}
            placement="top"
            title={
                joined
                    ? `You’re on the waitlist and ${handle} is secured!`
                    : "Reserve server handle"
            }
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
                {/* Reserving, the handle is out of reach; reserved, it is
                    settled: read-only, with the check that says so. */}
                <CloudHandleField
                    autoFocus={props.state === "open"}
                    disabled={props.state === "reserving"}
                    {...(line.text === undefined ? {} : { hint: line.text })}
                    {...(line.tone ? { tone: line.tone } : {})}
                    onSubmit={() => props.onReserve?.()}
                    onValueChange={(value) => props.onHandleChange?.(value)}
                    readOnly={joined}
                    secured={joined}
                    value={props.handle}
                />
            </div>
        </SetupPage>
    );
}
