import { HappyAgentApiError } from "happy-desktop-client";

import { ProjectRegistrationError } from "./projectRegistrationError.js";
import { t } from "happy-desktop-i18n";

export {
    ProjectRegistrationError,
    type ProjectRegistrationErrorCode,
} from "./projectRegistrationError.js";

/**
 * The host refused a send outright, so the message it carried was never
 * delivered and its row is gone. Other acceptance failures leave delivery
 * unknown, and are deliberately not this.
 */
export class MessageRefusedError extends Error {
    constructor(
        message: string,
        /** The host's own name for why, when it gave one. */
        readonly code?: string,
    ) {
        super(message);
        this.name = "MessageRefusedError";
    }
}

/** A send refused for good because the message it forwards is gone; its own words can still go. */
export class MessageForwardGoneError extends MessageRefusedError {
    constructor(message: string) {
        super(message);
        this.name = "MessageForwardGoneError";
    }
}

export class ProjectRegistrationProtocolError extends Error {
    constructor(
        readonly code: "invalid_response" | "request_failed",
        readonly status: number | undefined,
        message: string,
    ) {
        super(message);
        this.name = "ProjectRegistrationProtocolError";
    }
}

export function projectRegistrationError(error: unknown): Error {
    if (error instanceof HappyAgentApiError) {
        return new ProjectRegistrationError(
            error.code ?? "invalid_request",
            error.status,
            error.message,
        );
    }
    if (error instanceof Error) {
        return new ProjectRegistrationProtocolError("request_failed", undefined, error.message);
    }
    return new ProjectRegistrationProtocolError(
        "invalid_response",
        undefined,
        t().desktop.connection.unreadableAnswer,
    );
}
