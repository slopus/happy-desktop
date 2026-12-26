import { parseHappyUrl, formatHappyUrl, type HappyVaultFileLink } from "happy-desktop-client";

/**
 * How a link to a vault is written where other people may read it. `vaults` once the server says
 * every current app opens `happy://vaults/<id>` (`capabilities.vaultLinks`); `surfaces`, which every
 * app has always opened, until then and on a Happy Agent.
 */
export type HappyAgentVaultLinkHost = HappyVaultFileLink["host"];

/** The link to a vault, `happy://vaults/<id>`, in the form `host` says is read here. */
export function happyAgentVaultUrl(vaultId: string, host: HappyAgentVaultLinkHost): string {
    return formatHappyUrl({
        type: "reference",
        reference: { kind: host === "vaults" ? "vault" : "surface", id: vaultId },
    });
}

/**
 * The same link with a vault written `surfaces/<id>`. Every https link says it so, whatever the
 * server offers: link.happy.page reads no other form, and older apps open no other.
 */
export function happyAgentVaultUrlShared(url: string): string {
    const link = parseHappyUrl(url);
    if (link?.type === "vaultFile" && link.vaultFile.host === "vaults")
        return formatHappyUrl({ ...link, vaultFile: { ...link.vaultFile, host: "surfaces" } });
    if (link?.type === "reference" && link.reference.kind === "vault")
        return formatHappyUrl({
            ...link,
            reference: { kind: "surface", id: link.reference.id },
        });
    return url;
}
