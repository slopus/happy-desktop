/**
 * Whether a request that failed with this HTTP status is worth sending again
 * as it is: it was never answered (`undefined`), the server failed, or it
 * turned the request away for now — sign in first (`401`), too slow (`408`),
 * too many (`429`) — rather than for what it carries.
 */
export function requestRetriable(status: number | undefined): boolean {
    return (
        status === undefined ||
        status < 400 ||
        status >= 500 ||
        status === 401 ||
        status === 408 ||
        status === 429
    );
}
