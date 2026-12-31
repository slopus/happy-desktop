import type { RemoteSource } from "happy-desktop-client";

export type HappyAgentProjectCloneProvider = "custom" | "github" | "gitlab";

export interface ParsedProjectCloneAddress {
    readonly name: string;
    readonly source: RemoteSource;
}

export function parseProjectCloneAddress(
    provider: HappyAgentProjectCloneProvider,
    address: string,
): ParsedProjectCloneAddress | undefined {
    const value = address.trim();
    if (value.length === 0 || /[\u0000-\u001F\u007F-\u009F]/u.test(value)) return undefined;

    if (provider !== "custom") {
        const shorthand = repositoryShorthand(provider, value);
        if (shorthand !== undefined) return shorthand;
    }

    const hasUrlScheme = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//u.test(value);
    const scp = hasUrlScheme
        ? null
        : /^(?:[A-Za-z0-9._-]+@)?(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.-]+):([^:\u0000-\u0020\u007F\\][^\u0000-\u0020\u007F\\]*)$/u.exec(
              value,
          );
    if (scp !== null) {
        if (provider === "github" && scp[1]?.toLowerCase() !== "github.com") return undefined;
        const name = repositoryName(scp[2] ?? "");
        return name === undefined ? undefined : { name, source: { kind: "git", url: value } };
    }

    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return undefined;
    }
    if (
        (url.protocol !== "https:" && url.protocol !== "ssh:") ||
        url.hostname.length === 0 ||
        url.search.length > 0 ||
        url.hash.length > 0 ||
        url.password.length > 0 ||
        (url.protocol === "https:" && url.username.length > 0) ||
        url.pathname.length <= 1
    ) {
        return undefined;
    }
    const hostname = url.hostname.toLowerCase();
    if (provider === "github" && hostname !== "github.com" && hostname !== "www.github.com") {
        return undefined;
    }
    if (provider === "gitlab" && (hostname === "github.com" || hostname === "www.github.com")) {
        return undefined;
    }

    const name = repositoryName(url.pathname);
    if (name === undefined) return undefined;
    if (provider === "github" && url.protocol === "https:") {
        const segments = repositorySegments(url.pathname);
        if (segments.length !== 2) return undefined;
        const repository = segments.join("/");
        return { name, source: { kind: "github", repository } };
    }
    return { name, source: { kind: "git", url: value } };
}

function repositoryShorthand(
    provider: Exclude<HappyAgentProjectCloneProvider, "custom">,
    value: string,
): ParsedProjectCloneAddress | undefined {
    const prefix = provider === "github" ? "github.com/" : "gitlab.com/";
    const withoutHost = value.toLowerCase().startsWith(prefix) ? value.slice(prefix.length) : value;
    if (withoutHost.includes(":") || withoutHost.includes("@") || withoutHost.includes("://"))
        return undefined;
    const segments = repositorySegments(`/${withoutHost}`);
    if (segments.length < 2 || (provider === "github" && segments.length !== 2)) return undefined;
    const name = repositoryName(segments.at(-1) ?? "");
    if (name === undefined) return undefined;
    if (provider === "github") {
        const repository = segments.join("/");
        return { name, source: { kind: "github", repository } };
    }
    return {
        name,
        source: { kind: "git", url: `https://gitlab.com/${segments.join("/")}.git` },
    };
}

function repositorySegments(path: string): string[] {
    const segments = path.split("/").filter(Boolean);
    if (segments.length === 0) return [];
    const last = segments.at(-1);
    if (last?.toLowerCase().endsWith(".git")) {
        segments[segments.length - 1] = last.slice(0, -4);
    }
    return segments.every((segment) => segment !== "." && segment !== "..") ? segments : [];
}

function repositoryName(path: string): string | undefined {
    const segments = repositorySegments(path);
    const name = segments.at(-1);
    if (name === undefined || name.length === 0 || /[\s\\/?#]/u.test(name)) return undefined;
    return name;
}
