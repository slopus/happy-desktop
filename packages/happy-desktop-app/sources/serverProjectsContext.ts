import { createContext } from "react";

/**
 * The projects of the Happy Cloud server on screen, while its `projects` flag
 * is on: what a `happy://projects/<id>` link in its conversations reads as,
 * and how it opens. Absent elsewhere, where such a link names a Happy Agent's
 * own project and resolves as it always has.
 */
export interface ServerProjectReferences {
    readonly names: ReadonlyMap<string, string>;
    readonly open: (projectId: string) => void;
}

export const ServerProjectsContext = createContext<ServerProjectReferences | undefined>(undefined);
