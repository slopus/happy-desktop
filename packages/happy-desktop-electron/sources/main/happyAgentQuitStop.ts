import type { HappyDaemonPaths } from "./happyAgentBinaryPaths";
import { HappyAgentDaemonClient, happyAgentDaemonTokenRead } from "./happyAgentDaemonClient";

/**
 * How long quitting may take over the daemon, all told. The menu bar's "Quit Happy"
 * gives the whole app 15 seconds to go, so this stays inside it.
 */
const QUIT_STOP_MS = 12_000;
/** How much of that may go on waiting for commands already starting the daemon. */
const QUIT_LAUNCH_MS = 8_000;
const QUIT_STOP_POLL_MS = 200;

/**
 * Asks the running daemon to shut down now, without waiting for its agents.
 *
 * It returns once the daemon has accepted: the daemon closes its own database and
 * sockets on the way out and needs nobody waiting. One still starting refuses
 * everything but health, so it is asked again when it is ready. No answer at all
 * means there is nothing to stop.
 *
 * `launches` are the commands starting the daemon as the person quit. The daemon is
 * detached from them and cannot be called back, so they are waited for first. Unless
 * all of them succeeded one may still be on its way, and is looked for until the time
 * runs out; one slower than that is left running, with its menu bar item to quit it.
 */
export async function happyAgentQuitStop(
    paths: HappyDaemonPaths,
    launches: readonly Promise<unknown>[],
): Promise<void> {
    const signal = AbortSignal.timeout(QUIT_STOP_MS);
    const coming =
        launches.length > 0 &&
        !(await Promise.race([
            Promise.all(launches).then(
                () => true,
                () => false,
            ),
            new Promise<false>((resolve) => setTimeout(() => resolve(false), QUIT_LAUNCH_MS)),
        ]));
    let stopped = false;
    for (;;) {
        const token = await happyAgentDaemonTokenRead(paths.tokenPath);
        const client = token
            ? new HappyAgentDaemonClient({ socketPath: paths.socketPath, token })
            : undefined;
        const health = await client?.health(signal).catch(() => undefined);
        if (health?.shuttingDown === true && !coming) return;
        if (client && health?.ready && health.shuttingDown !== true) {
            await client.shutdown(signal);
            // A command replacing this daemon may yet start the next one.
            if (!coming) return;
            stopped = true;
        }
        if (signal.aborted && stopped) return;
        if (signal.aborted)
            throw new Error("Happy Agent did not answer in time to be stopped with Happy.");
        if (!health && !coming) return;
        await new Promise((resolve) => setTimeout(resolve, QUIT_STOP_POLL_MS));
    }
}
