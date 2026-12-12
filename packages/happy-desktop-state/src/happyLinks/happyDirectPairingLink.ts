/*
 * Direct pairing links: the Happy Agent's direct pairing code carried in the
 * fragment of an https URL on link.happy.page, so one QR code serves every
 * phone. The camera opens Happy where it is installed and pairs; anywhere
 * else the page sends the person to their store, and they scan it again.
 *
 *     happy://direct?<bundle>  →  https://link.happy.page/#1/direct?<bundle>
 *
 * The bundle is copied verbatim. Everything after `#` stays in the browser,
 * so the pairing secret never reaches link.happy.page. The phone apps and the
 * page share this grammar.
 */

import { HAPPY_SHARE_LINK_ORIGIN } from "./happyShareLink.js";

const DIRECT_CODE = /^happy:\/\/direct\?([A-Za-z0-9_-]+={0,2})$/u;

/**
 * The link one QR code carries for a direct pairing code, or undefined for
 * anything that is not exactly `happy://direct?<base64url bundle>`.
 */
export function happyDirectPairingLinkFormat(code: string): string | undefined {
    const bundle = DIRECT_CODE.exec(code)?.[1];
    return bundle === undefined ? undefined : `${HAPPY_SHARE_LINK_ORIGIN}/#1/direct?${bundle}`;
}
