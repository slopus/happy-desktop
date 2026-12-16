/** Why the host refused to register a folder as a project. It imports nothing, so the
 * Electron main process can use it through `happy-desktop-state/host`. */
export type ProjectRegistrationErrorCode =
    | "invalid_request"
    | "path_missing"
    | "not_directory"
    | "path_inaccessible"
    | "not_git_repository"
    | "not_git_top_level"
    | "managed_workspace_unavailable"
    | "project_id_conflict"
    | (string & {});

export class ProjectRegistrationError extends Error {
    constructor(
        readonly code: ProjectRegistrationErrorCode,
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = "ProjectRegistrationError";
    }
}
