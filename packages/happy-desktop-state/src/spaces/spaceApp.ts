import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import {
    APP_API,
    APP_API_SDK,
    appApiCreate,
    spaceApiEndpoints,
    type AppApiRequest,
    type AppApiResponse,
} from "./appApi.js";
import { spacePath, type SpaceVersion } from "./spaceRead.js";
import { t } from "happy-desktop-i18n";

export type SpaceResponse = AppApiResponse;

export interface SpaceAppFile {
    readonly bytes: Uint8Array;
    readonly mimeType: string;
}
export type SpaceFiles = ReadonlyMap<string, SpaceAppFile>;
export type SpaceAppRequest = AppApiRequest;

/** The only transport a Space receives. Its identity, environment and credentials stay here. */
export function spaceAppCreate(response: SpaceResponse, id: string, preview: boolean) {
    const base = spacePath(id);
    const app = `${base}${preview ? "/preview" : ""}`;
    return {
        request: appApiCreate(response, app, spaceApiEndpoints),
        async filesRead(version: SpaceVersion, signal: AbortSignal): Promise<SpaceFiles> {
            const files = new Map<string, SpaceAppFile>();
            const pending = [
                ...version.files.map((file) => ({
                    path: file.path,
                    size: file.size,
                    mimeType: file.mimeType,
                    endpoint: `${base}/versions/${version.number}/files/${file.path.split("/").map(encodeURIComponent).join("/")}`,
                })),
                ...APP_API_SDK.map((name) => ({
                    path: `${APP_API}${name}`,
                    size: undefined,
                    mimeType: name.endsWith(".css") ? "text/css" : "text/javascript",
                    endpoint: `${app}${APP_API}${name}`,
                })),
            ];
            const load = async () => {
                while (pending.length) {
                    const file = pending.shift()!;
                    const answer = await response(file.endpoint, {
                        signal,
                        redirect: "error",
                        referrerPolicy: "no-referrer",
                    });
                    if (!answer.ok)
                        throw new HappyCloudRequestRefusal(
                            t().desktop.space.fileLoadFailed({ path: file.path }),
                            undefined,
                            answer.status,
                            undefined,
                        );
                    const bytes = new Uint8Array(await answer.arrayBuffer());
                    if (file.size !== undefined && file.size !== bytes.byteLength)
                        throw new UserError(t().desktop.space.fileIncomplete({ path: file.path }));
                    files.set(file.path, { bytes, mimeType: file.mimeType });
                }
            };
            // A bundle can hold hundreds of files. Bound simultaneous reads on this connection.
            await Promise.all(Array.from({ length: 6 }, load));
            return files;
        },
    };
}
