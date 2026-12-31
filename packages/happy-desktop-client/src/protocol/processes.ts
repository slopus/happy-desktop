/** Background processes: an agent's work that outlived the tool call that started it. */

import type { Cuid2, ResourceVersion, Timestamp } from "./common.js";

/**
 * The process object.
 *
 * Process output does not travel through this API at all: what it announces is
 * existence and state, so a client can show what is running and its command.
 */
export interface BackgroundProcess {
    id: Cuid2;
    /** The agent that started it. */
    agentId: Cuid2;
    /** The command line the process was started with. */
    command: string;
    /** In compact snapshots only, an exited command available from agent activity. */
    commandOmitted?: boolean;
    status: "running" | "exited";
    /** `null` while running, and after a kill that produced no code. */
    exitCode: number | null;
    /**
     * The connection to its computer was lost before its exit code came back, so
     * nobody knows how it ended. It may turn out to be running still. Absent is
     * false, as from a server that never says.
     */
    lost?: boolean;
    version: ResourceVersion;
    startedAt: Timestamp;
    endedAt: Timestamp | null;
}

/** `DELETE /v0/agents/:agentId/processes/:processId` */
export interface BackgroundProcessResponse {
    process: BackgroundProcess;
}
