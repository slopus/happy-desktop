import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentNetworkFailed } from "../happyAgent/happyAgentSupport.js";
import {
    happyCloudOnboardingChatSent,
    type HappyCloudOnboardingChatCall,
    type HappyCloudOnboardingChatHost,
    type HappyCloudOnboardingChatReply,
} from "./happyCloudOnboardingChatApi.js";
import { t } from "happy-desktop-i18n";

/** How long a chat call may take, past a read's own long poll. */
const CALL_TIMEOUT_MS = 10_000;
/** How long one picture's bytes may take. */
const MEDIA_TIMEOUT_MS = 30_000;

/**
 * The onboarding chat on its server's own API (`/v0/onboarding/chat`), with
 * the server's own sign-in: the same chat and the same JSON as the account
 * API serves, for the server the sign-in is for. So a computer signed in to
 * the server alone, as one signed in from a phone is, reads it as well. A
 * chat is never made here: the server it belongs to exists already.
 */
export function happyCloudOnboardingChatServerHostCreate(
    request: HappyCloudRequest,
): HappyCloudOnboardingChatHost & {
    installed(
        serverId: string,
        replyTo: string,
        gate: string,
        after: string | undefined,
        /** Told the server's reply as it came. */
        onReply?: (reply: HappyCloudOnboardingChatReply) => void,
    ): Promise<ReturnType<typeof happyCloudOnboardingChatSent>>;
} {
    const send = async (
        method: "GET" | "POST",
        path: string,
        body: unknown,
        timeoutMs: number,
    ): Promise<HappyCloudOnboardingChatReply> => {
        const deadline = AbortSignal.timeout(timeoutMs);
        try {
            const answer = await request(method, path, body, undefined, deadline);
            return { ok: true, value: { status: 200, body: answer } };
        } catch (error) {
            if (deadline.aborted)
                return { ok: false, code: "timed_out", message: happyAgentNetworkFailed() };
            // A refusal the server itself wrote is read like the account API's.
            if (
                error instanceof HappyCloudRequestRefusal &&
                error.message !== happyAgentNetworkFailed()
            )
                return { ok: true, value: { status: error.status, body: error.body } };
            return { ok: false, code: "unreachable", message: happyAgentNetworkFailed() };
        }
    };
    return {
        picks: true,
        async installed(serverId, replyTo, gate, after, onReply) {
            const reply = await send(
                "POST",
                "v0/onboarding/chat/messages",
                {
                    reply_to: replyTo,
                    step: { id: gate, outcome: "installed" },
                    ...(after === undefined ? {} : { after }),
                },
                CALL_TIMEOUT_MS,
            );
            onReply?.(reply);
            return happyCloudOnboardingChatSent(reply, replyTo, serverId);
        },
        async media(_serverId, digest) {
            // The bytes, not JSON: `request` answers a Blob for any other `accept`.
            const answer = await request(
                "GET",
                `v0/onboarding/chat/media/${encodeURIComponent(digest)}`,
                undefined,
                { accept: "*/*" },
                AbortSignal.timeout(MEDIA_TIMEOUT_MS),
            ).catch(() => undefined);
            return answer instanceof Blob ? answer : undefined;
        },
        call(call: HappyCloudOnboardingChatCall) {
            switch (call.kind) {
                case "create":
                    return Promise.resolve({
                        ok: false,
                        code: "invalid_request",
                        message: t().desktop.cloudChat.noAnotherServer,
                    });
                case "read": {
                    const query = new URLSearchParams({ wait: String(call.wait) });
                    if (call.after !== undefined) query.set("after", call.after);
                    return send(
                        "GET",
                        `v0/onboarding/chat?${query.toString()}`,
                        undefined,
                        call.wait * 1000 + CALL_TIMEOUT_MS,
                    );
                }
                case "message":
                    return send(
                        "POST",
                        "v0/onboarding/chat/messages",
                        {
                            reply_to: call.replyTo,
                            ...("text" in call.content
                                ? { text: call.content.text }
                                : "optionId" in call.content
                                  ? { option_id: call.content.optionId }
                                  : { option_ids: call.content.optionIds }),
                            ...(call.after === undefined ? {} : { after: call.after }),
                        },
                        CALL_TIMEOUT_MS,
                    );
                case "complete":
                    return send("POST", "v0/onboarding/chat/complete", undefined, CALL_TIMEOUT_MS);
            }
        },
    };
}
