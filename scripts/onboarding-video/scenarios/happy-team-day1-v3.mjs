import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
    latestApproval,
    newTask,
    note,
    read,
    send,
    settings,
    waitForWork,
} from "./happy-team-day1.mjs";

export const realtime = true;
export const signInOffCamera = true;
export const lineup = [
    { id: "kirill", badge: "Kirill · Founding Owner", chapter: "Set up the team" },
    { id: "alex", badge: "Alex · Engineer", chapter: "Find out how Desktop builds" },
    { id: "mia", badge: "Mia · Growth", chapter: "Start a growth task" },
    { id: "steve", badge: "Steve · Co-Owner", chapter: "Catch up with the team" },
];

const part = (name) => `[data-happy-desktop-ui="${name}"]`;
const shown = (locator) => locator.filter({ visible: true }).last();
const activeItem = `${part("sidebar-item")}[data-active]`;
const starter = (page) => shown(page.locator('[data-greeting-starter="true"]'));
const busy = (page) => shown(page.locator(`${part("conversation-status-line")}[data-active-turn]`));
const body = (page) => page.locator(`${part("message-list")} ${part("message-body")}`);
const chip = (page, name) => shown(page.getByRole("button", { name }));
const namedLink = (page, name, prefix) =>
    shown(page.getByRole("link", { name, exact: true }).and(page.locator(`a[href^="${prefix}"]`)));
const selected = (page, name) => page.locator(activeItem).getByText(name, { exact: true });
const cue = (scene, name) => scene.page.screenshot({ path: join(scene.directory, `${name}.png`) });

async function land(scene, name, destination, landOn) {
    const { page, director } = scene;
    const screen = page.getByTestId("cloud-onboarding-screen");
    const step = screen.locator('[aria-current="step"]');
    const title = screen.locator(part("setup-page-title"));
    const go = chip(page, /^Go Happy$/i);
    await go.or(title).first().waitFor({ timeout: 60_000 });
    if (await go.isVisible()) await go.click();
    await title.waitFor();
    const completion = page.waitForResponse(
        (response) =>
            new URL(response.url()).pathname === "/v0/onboarding/complete" && response.ok(),
        { timeout: 180_000 },
    );
    void completion.catch(() => undefined);

    await page.evaluate(
        ({ activeItem, destination, composer, status }) => {
            const visible = (node) =>
                !!node &&
                node.getClientRects().length > 0 &&
                getComputedStyle(node).visibility !== "hidden";
            const exists = (selector) => [...document.querySelectorAll(selector)].some(visible);
            window.take3Handoff = [];
            let last;
            const frame = () => {
                const flags = {
                    setup: exists('[data-testid="cloud-onboarding-screen"]'),
                    active: [...document.querySelectorAll(activeItem)].some(
                        (node) => visible(node) && node.textContent.includes(destination),
                    ),
                    chat: exists(composer),
                    hello: exists('[data-greeting-starter="true"]'),
                    working: exists(status),
                };
                const key = JSON.stringify(flags);
                if (key !== last)
                    window.take3Handoff.push({ ms: Math.round(performance.now()), ...flags });
                last = key;
                if (flags.setup || !flags.active || !flags.chat || !flags.hello || !flags.working)
                    requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
        },
        {
            activeItem,
            destination,
            composer: part("composer-textarea"),
            status: `${part("conversation-status-line")}[data-active-turn]`,
        },
    );

    let clickedAt;
    while (await screen.isVisible()) {
        const heading = (await title.innerText()).trim();
        const stage = await step
            .first()
            .getAttribute("aria-label", { timeout: 350 })
            .catch(() => null);
        await note(scene, heading);
        if (heading === "Create your profile") {
            const field = screen.getByRole("textbox", { name: "Name", exact: true });
            if ((await field.inputValue()) !== name) await director.type(field, name);
        }
        await director.hold(4);
        const controls = screen.locator("button:enabled").and(
            screen.getByRole("button", {
                name: /^(Continue|Skip for now|Finish onboarding|Finish setup|Start working|Open Happy)$/i,
            }),
        );
        // Pin this exact button. A detached option is a transition, not a reason
        // to let Playwright find a matching Skip again on another gate.
        if (!(await controls.count())) {
            await page.waitForTimeout(150);
            continue;
        }
        const button = await controls
            .first()
            .elementHandle({ timeout: 1000 })
            .catch(() => undefined);
        if (!button) continue;
        clickedAt = director.now();
        await button.click({ timeout: 1500 }).catch((error) => {
            if (!/detached|not attached|Timeout/i.test(error.message)) throw error;
        });
        if (/get happy on your phone/i.test(heading)) {
            await starter(page).waitFor({ timeout: 45_000 });
            break;
        }
        await page.waitForFunction(
            ({ stage, heading, screen }) => {
                const root = document.querySelector(screen);
                return (
                    !root ||
                    (stage !== null &&
                        root.querySelector('[aria-current="step"]')?.getAttribute("aria-label") !==
                            stage) ||
                    root
                        .querySelector('[data-happy-desktop-ui="setup-page-title"]')
                        ?.innerText.trim() !== heading
                );
            },
            { stage, heading, screen: '[data-testid="cloud-onboarding-screen"]' },
            { timeout: 35_000 },
        );
    }

    await selected(page, destination).waitFor();
    await starter(page).waitFor();
    assert.equal(await starter(page).getAttribute("data-agent"), "");
    assert.equal(await starter(page).getAttribute("data-generation-status"), "complete");
    await cue(scene, "01-landing");
    const answer = await (await completion).json();
    assert.equal(answer.landOn, landOn);
    assert.equal(typeof answer.landingAgentId, "string");
    const frames = await page.evaluate(() => window.take3Handoff);
    const handoff = frames
        .slice(frames.findIndex((frame) => frame.setup) + 1)
        .filter((frame) => !frame.setup);
    const clean =
        handoff.length > 0 && handoff.every((frame) => frame.active && frame.chat && frame.hello);
    await writeFile(
        join(scene.directory, "handoff.json"),
        JSON.stringify({ landOn, clean, frames }, null, 2),
    );
    await note(
        scene,
        `landOn: ${landOn}; blank-frame probe: ${clean ? "clean" : "check handoff.json"}; live status: ${await busy(page).isVisible()}`,
    );
    await waitSettled(scene, `${name}’s first greeting`, starter(page), clickedAt);
    return answer.landingAgentId;
}

async function waitSettled(scene, label, marker, startedAt) {
    let quiet;
    await waitForWork(
        scene,
        {
            async isVisible() {
                if (
                    (marker && !(await marker.isVisible())) ||
                    (await busy(scene.page).isVisible())
                ) {
                    quiet = undefined;
                    return false;
                }
                quiet ??= performance.now();
                return performance.now() - quiet >= 900;
            },
        },
        label,
        startedAt,
    );
}

function actionAnswer(page) {
    return page.waitForResponse(
        (response) =>
            response.request().method() === "POST" &&
            /\/versions\/\d+\/actions$/.test(new URL(response.url()).pathname),
        { timeout: 45_000 },
    );
}

async function approval(scene, denied = false) {
    const { page } = scene;
    const { button, diff } = latestApproval(page);
    await read(scene, diff, 4);
    await button.scrollIntoViewIfNeeded();
    await cue(scene, "02-rules-diff");
    const answer = actionAnswer(page);
    await button.click();
    const response = await answer;
    if (denied) {
        assert.equal(response.status(), 403);
        await read(
            scene,
            shown(
                page
                    .locator(part("gen-ui-approval-error"))
                    .filter({ hasText: /server owner.*Kirill|Kirill.*server owner/is }),
            ),
            6,
        );
        await cue(scene, "03-owner-refusal");
        return;
    }
    assert.ok(response.ok());
    assert.equal((await response.json()).action?.outcome?.type, "success");
    const confirmation = shown(
        body(page).filter({ hasText: /^Approved and applied handbook change: /i }),
    );
    await waitSettled(scene, "Chief confirms Team Rules", confirmation);
    assert.equal(await confirmation.locator('[data-leading],[aria-label="Done"]').count(), 0);
    await read(scene, confirmation, 4);
}

async function kirill(scene) {
    const { page } = scene;
    const agentId = await land(scene, "Kirill", "Chief of Staff", "chief");
    const pitch = shown(page.locator(part("message-list")).getByText(/team rules/i));
    await read(scene, pitch, 4);
    await cue(scene, "02-chief-pitch");
    await send(scene, "yeah let's draft team rules from slopus/happy-desktop. no repo changes");
    if (!(await latestApproval(page).button.isVisible())) {
        await send(
            scene,
            "slopus/happy-desktop is enough for now. can you show me the draft to approve?",
        );
    }
    await approval(scene);

    await send(scene, "also can we save an Auth0 token for the team?");
    const card = shown(page.locator(part("gen-ui")).filter({ hasText: /auth0/i }));
    const add = shown(
        card.getByRole("button", { name: /add secret|save.*(?:token|secret)|create secret/i }),
    );
    if (!(await add.isVisible()))
        await send(scene, "can i save it right here without pasting it in chat?");
    await read(scene, add, 4);
    await add.click();
    const dialog = shown(page.getByRole("dialog"));
    const token = shown(
        dialog
            .locator(`${part("secret-value-field")}:not([data-shown])`)
            .getByPlaceholder("Enter value"),
    );
    await token.fill("dummy-auth0-token-eval-only");
    await read(scene, dialog, 4);
    const action = actionAnswer(page);
    await dialog.getByRole("button", { name: /^(Create secret|Save secret)$/i }).click();
    const result = await action;
    assert.ok(result.ok());
    const { messageId, outcome, kind } = (await result.json()).action;
    assert.equal(kind, "cluster_secret");
    assert.equal(outcome.type, "success");
    assert.ok(messageId);
    const confirmation = shown(body(page).filter({ hasText: /^Auth0.* is saved\.$/i }));
    await waitSettled(scene, "Chief confirms the saved token", confirmation);
    // Read just the acknowledged message from durable history. This proves the
    // visible bubble isn't just the local echo without reloading mid-take.
    const path = `/v0/agents/${encodeURIComponent(agentId)}/messages`;
    const history = await page.request.get(new URL(path, page.url()).href);
    assert.ok(history.ok());
    const snapshot = await history.json();
    assert.ok(
        snapshot.runs?.some((run) => run.messages?.some((message) => message.id === messageId)),
        "Secret confirmation was absent from server history",
    );
    const text = (await confirmation.innerText()).trim();
    assert.match(text, /^Auth0.* is saved\.$/i);
    assert.doesNotMatch(text, /\bID\b|\b\d{12,}\b/i);
    assert.equal(await confirmation.locator('[data-leading],[aria-label="Done"]').count(), 0);
    await read(scene, confirmation, 5);
    await cue(scene, "03-token-saved");
}

async function alex(scene) {
    await land(scene, "Alex", "Your Joy", "joy");
    await newTask(scene);
    await send(scene, "check slopus/happy-desktop and tell me how it builds");
    await send(scene, "add that build tip to our team rules so i can review it");
    if (!(await latestApproval(scene.page).button.isVisible()))
        await send(scene, "can you show me the draft to approve?");
    await approval(scene, true);
}

async function mia(scene) {
    const { page } = scene;
    await land(scene, "Mia", "Your Joy", "joy");
    await newTask(scene);
    await send(scene, "help me pick three things to track on the Happy landing page");
    await send(scene, "i have a posthog key. can you ask the owners to set it up for me?");
    const ask = chip(page, /^(Ask (the )?owners|Yes, ask (them|the owners))$/i);
    if ((await ask.isVisible()) && (await ask.isEnabled())) {
        await ask.click();
        await waitSettled(scene, "Mia sends the PostHog request");
    }
    await read(scene, shown(body(page).filter({ hasText: /posthog/i })), 4);
}

async function steve(scene) {
    const { page } = scene;
    if (scene.phase === "steve-handbook") {
        const go = chip(page, /^Go Happy$/i);
        const settingsButton = chip(page, /^Settings$/i);
        await go.or(settingsButton).last().waitFor();
        if (await go.isVisible()) await go.click();
        await steveHandbook(scene);
        return;
    }
    await land(scene, "Steve", "Your Joy", "joy");
    const permissions = await page.request.get(new URL("/v0/permissions", page.url()).href);
    assert.equal((await permissions.json()).owner, true);
    const chief = namedLink(page, "Chief of Staff", "happy://agents/");
    await read(scene, chief, 4);
    await chief.click();
    await selected(page, "Chief of Staff").waitFor();
    const request = shown(
        page.locator('[data-notice-kind="ownerRequest"]').filter({ hasText: /Mia.*PostHog/i }),
    );
    await read(scene, request, 6);
    await cue(scene, "02-posthog-notice");
    await settings(scene, "Secrets");
    const secret = shown(
        page
            .locator(part("happy-agent-cluster-secret"))
            .filter({ hasText: /auth0/i })
            .filter({ hasText: /you manage/i }),
    );
    await read(scene, secret, 5);
    await steveHandbook(scene);
}

async function steveHandbook(scene) {
    const { page } = scene;
    await settings(scene, "Handbook");
    const rules = shown(page.getByText(/^Team rules(?:\s*[—–:-].+)?$/i));
    await rules.click();
    await read(
        scene,
        shown(page.getByText(/slopus\/happy-desktop|build and test|before merging/i)),
        6,
    );
    await cue(scene, "03-handbook");
}

export default { kirill, alex, mia, steve };
