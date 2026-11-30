import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const part = (name) => `[data-happy-desktop-ui="${name}"]`;
const exact = (page, name) => page.getByRole("button", { name, exact: true });
const visible = (locator) => locator.filter({ visible: true });
const composer = (page) => visible(page.locator(part("composer-textarea"))).last();
const busy = (page) =>
    visible(page.locator(`${part("conversation-status-line")}[data-active-turn]`)).last();
const transcript = (page) => visible(page.locator(part("message-list"))).last();
const progress = (page) =>
    transcript(page).locator(`${part("message-body")}, ${part("agent-trace-row-title")}`);
const latest = (locator) => visible(locator).last();

export async function note(scene, label) {
    console.log(`[${scene.persona.id}] ${label}`);
}

export async function read(scene, target, seconds = 7) {
    if (target) {
        await target.waitFor({ state: "visible", timeout: 60_000 });
        await target.evaluate((node) =>
            node.scrollIntoView({ behavior: "smooth", block: "nearest" }),
        );
        await pause(450);
    }
    await scene.director.hold(seconds);
}

async function cue(scene, name, target) {
    await read(scene, target);
    await scene.page.screenshot({ path: join(scene.directory, `${name}.png`) });
}

function sidebar(scene, name) {
    return latest(
        scene.page
            .locator(part("sidebar"))
            .getByText(name === "Joy" ? /^(Your )?Joy$/ : name, { exact: true }),
    );
}

export async function openChat(scene, name) {
    await sidebar(scene, name).click();
    await composer(scene.page).waitFor();
}

export async function onboarding(scene, name, destination, { verifyLanding = false } = {}) {
    const { page } = scene;
    const screen = page.getByTestId("cloud-onboarding-screen");
    const title = screen.locator(part("setup-page-title"));
    const ready = sidebar(scene, destination);
    const intro = exact(page, "Go Happy");
    await title.or(ready).or(intro).first().waitFor({ timeout: 60_000 });
    if (await intro.isVisible()) await scene.director.click(intro, title.or(ready).first());
    const shown = new Set();
    while (await screen.isVisible()) {
        const stage = (await title.innerText()).split("\n")[0];
        if (shown.has(stage)) throw new Error(`Onboarding did not leave: ${stage}`);
        shown.add(stage);
        await note(scene, stage);
        if (stage === "Create your profile") {
            const field = screen.getByRole("textbox", { name: "Name", exact: true });
            if ((await field.inputValue()) !== name) {
                await field.clear();
                await field.pressSequentially(name, { delay: 110 });
            }
        }
        await read(scene, title, 6);
        const next = screen.getByRole("button", {
            name: /^(Continue|Finish onboarding|Finish setup|Start working|Open Happy)$/i,
        });
        const skip = screen.getByRole("button", { name: "Skip for now", exact: true });
        if ((await next.count()) === 1 && (await next.isEnabled())) await next.click();
        else if ((await skip.count()) === 1 && (await skip.isEnabled())) await skip.click();
        else {
            await next.or(ready).first().waitFor({ timeout: 15_000 });
            if (!(await screen.isVisible())) break;
        }
        await page.waitForFunction(
            ({ titleSelector, previous }) => {
                const heading = document.querySelector(titleSelector);
                return !heading || heading.innerText.split("\n")[0].trim() !== previous;
            },
            { titleSelector: part("setup-page-title"), previous: stage },
            { timeout: 25_000 },
        );
    }
    await ready.waitFor({ timeout: 60_000 });
    if (verifyLanding) {
        await ready
            .locator('xpath=ancestor::*[@data-happy-desktop-ui="sidebar-item"][1]')
            .and(page.locator("[data-active]"))
            .waitFor();
        await composer(page).waitFor();
    } else await openChat(scene, destination);
}

export async function turnAfter(page) {
    return settledAfter(page, (await progress(page).allTextContents()).join("\n"));
}

function settledAfter(page, baseline) {
    let calmSince;
    return {
        async isVisible() {
            const changed = (await progress(page).allTextContents()).join("\n") !== baseline;
            if ((await busy(page).isVisible()) || !changed) {
                calmSince = undefined;
                return false;
            }
            calmSince ??= performance.now();
            return performance.now() - calmSince >= 750;
        },
    };
}

export async function waitForWork(scene, done, label, startedAt) {
    await scene.director.agentWait({
        busy: busy(scene.page),
        done,
        label,
        startedAt,
        progress: progress(scene.page),
    });
}

export async function send(scene, text, expected) {
    const { page, director } = scene;
    await jumpLatest(page);
    const sendButton = latest(page.getByRole("button", { name: /^(Send message|Create task)$/i }));
    const typed = text.replaceAll("’", "'").replaceAll("—", "-");
    const changed = await turnAfter(page);
    await director.type(composer(page), typed);
    // Keep the submitted prompt readable before the conversation moves.
    await director.hold(5);
    const submittedAt = director.now();
    await sendButton.click();
    const marker = typed.split(/\s+/u).slice(0, 9).join(" ");
    await page
        .locator(part("message-body"))
        .filter({ hasText: marker })
        .last()
        .waitFor({ timeout: 30_000 });
    await waitForWork(
        scene,
        expected
            ? { isVisible: async () => (await expected.isVisible()) && (await changed.isVisible()) }
            : changed,
        text,
        submittedAt,
    );
}

async function jumpLatest(page) {
    const jump = latest(exact(page, "Jump to latest"));
    if (await jump.isVisible()) await jump.click();
}

async function scrollChat(scene, direction = 1) {
    const viewport = transcript(scene.page).locator("[data-scrollbar-viewport]").first();
    await viewport.hover();
    for (let i = 0; i < 4; i++) {
        await scene.page.mouse.wheel(0, direction * 85);
        await pause(270);
    }
    await read(scene, undefined, 5);
}

export function latestApproval(page) {
    const button = latest(page.getByRole("button", { name: /^Approve & Apply$/i }));
    const card = button.locator(`xpath=ancestor::*[@data-happy-desktop-ui="gen-ui"][1]`);
    return { button, diff: card.locator(".happy-markdown-diff") };
}

async function approve(scene, frame, refused = false) {
    const { page } = scene;
    const { button, diff } = latestApproval(page);
    await read(scene, diff, 8);
    if (!refused) await cue(scene, frame, button);
    if (refused || (await button.isEnabled())) await button.click();
    if (refused) {
        const failure = latest(page.getByRole("button", { name: /^Approve & Apply, failed$/i }));
        await page.waitForFunction(() =>
            [...document.querySelectorAll('button[aria-label="Approve & Apply, failed"]')].some(
                (node) => /ask a server owner/i.test(node.title),
            ),
        );
        await failure.hover();
        await cue(scene, frame, failure);
    } else {
        await button.and(page.locator('[disabled][data-press="idle"]')).waitFor();
        await read(scene, button, 6);
        if (scene.persona.id === "kirill")
            await scene.page.screenshot({ path: join(scene.directory, `${frame}.png`) });
    }
}

export async function settings(scene, category) {
    const { page } = scene;
    const heading = page.locator(part("happy-agent-settings-heading-title"));
    if (!(await heading.isVisible())) await latest(exact(page, "Settings")).click();
    const row = latest(page.locator(part("sidebar")).getByText(category, { exact: true }));
    await row.click();
    await read(scene, heading, 6);
}

export async function newTask(scene) {
    await sidebar(scene, "New task").click();
    await composer(scene.page).waitFor();
}

async function steve(scene) {
    const { page } = scene;
    await onboarding(scene, "Steve", "Chief of Staff");
    await note(scene, "Chief of Staff greeting and pitch");
    const starter = latest(page.getByText(/Hi! Taking a look at what you connected/));
    if (await starter.isVisible()) await cue(scene, "01-steve-starter", starter);
    else await note(scene, "Starter not visible on reopening the completed greeting");
    const pitch = latest(page.getByRole("button", { name: /Yes, (take a look|let['’]s go)/i }));
    if (await pitch.count()) await cue(scene, "01-steve-pitch", pitch);
    const org = latest(page.getByRole("button", { name: "slopus", exact: true }));
    const beforeScout = (await progress(page).allTextContents()).join("\n");
    const settledAfterScout = settledAfter(page, beforeScout);
    if (
        (await pitch.count()) &&
        !(await org.isVisible()) &&
        (await pitch.getAttribute("aria-pressed")) !== "true"
    ) {
        await pitch.click();
        await waitForWork(scene, {
            async isVisible() {
                return (await org.isVisible()) || (await settledAfterScout.isVisible());
            },
        });
    }
    if ((await org.isVisible()) && (await org.getAttribute("aria-pressed")) !== "true") {
        await read(scene, org, 6);
        const beforeChoice = (await progress(page).allTextContents()).join("\n");
        await org.click();
        await waitForWork(scene, settledAfter(page, beforeChoice));
    }
    await scrollChat(scene, -1);
    await note(scene, "Owner security question");
    const securityQuestion =
        "Quick security question before I connect deploy keys: where does code actually run, and can a regular member accidentally touch or leak my owner secrets?";
    if (!(await latest(page.getByText(securityQuestion, { exact: true })).isVisible()))
        await send(scene, securityQuestion);
    await scrollChat(scene, -1);
    await note(scene, "Team repositories and Cloudflare secret card");
    const secretCard = latest(
        page.locator(`${part("gen-ui")} button`).filter({ hasText: /secret|cloudflare/i }),
    );
    await jumpLatest(page);
    if (!(await secretCard.isVisible())) {
        const request =
            "Add our key slopus repos to the team catalog if they are not there yet: happy, happy-agent, happy-desktop, and slopus.github.io. Don't modify or deploy anything in GitHub. Then show me a secure form here in chat to create an owners-only Cloudflare deploy secret called Cloudflare deploy, with a single environment variable CLOUDFLARE_API_TOKEN. Don't grant it to this task or ask me to paste it in chat.";
        if (
            await latest(page.getByText(/Add our key slopus repos to the team catalog/)).isVisible()
        )
            await waitForWork(scene, secretCard);
        else await send(scene, request, secretCard);
    }
    await read(scene, secretCard, 6);
    if (!(await latestApproval(page).button.count())) {
        await secretCard.click();
        const dialog = latest(page.getByRole("dialog"));
        const value = dialog
            .locator(`${part("secret-value-field")}:not([data-shown])`)
            .getByPlaceholder("Enter value");
        await value.waitFor();
        await value.fill("test_cf_deploy_token_1234567890abcdef");
        await cue(scene, "02-steve-secret", dialog);
        await dialog.getByRole("button", { name: /^(Create secret|Save secret)$/i }).click();
        await dialog.waitFor({ state: "hidden" });
        await read(scene, secretCard, 6);
    }
    await note(scene, "First Handbook draft approval");
    if (!(await latestApproval(page).button.count()))
        await send(
            scene,
            "Draft a shared Handbook page titled Team Instructions, or update it if it already exists. Explain our PR-first workflow, that deploy secrets stay with owners, and that testing happens on the shared gym-linux computer. Give me the inline Approve & Apply card; don’t publish it for me.",
            latestApproval(page).button,
        );
    await approve(scene, "03-steve-handbook");
    await note(scene, "Experimental plugins and team defaults");
    await settings(scene, "Plugins");
    const experimental = latest(page.getByRole("heading", { name: "Experimental", exact: true }));
    await experimental.locator("..").getByText("Pipelines", { exact: true }).waitFor();
    await experimental.locator("..").getByText("Memory", { exact: true }).waitFor();
    await cue(scene, "04-steve-experimental", experimental);
    if (await sidebar(scene, "Teams").count()) {
        await settings(scene, "Teams");
        await read(scene, undefined, 8);
    } else await note(scene, "Teams is not offered in this server's Settings sidebar");
}

async function alex(scene) {
    await onboarding(scene, "Alex", "Joy");
    await note(scene, "Joy welcome and engineering task");
    await read(scene, composer(scene.page), 8);
    if (await busy(scene.page).isVisible())
        await waitForWork(
            scene,
            settledAfter(scene.page, (await progress(scene.page).allTextContents()).join("\n")),
        );
    await newTask(scene);
    await send(
        scene,
        "Inspect slopus/happy-desktop on gym-linux and summarize the main build/test scripts, then propose adding a short build tip to our Team Instructions handbook. Please draft the edit and show the inline Approve & Apply card, but don’t publish it yourself.",
        latestApproval(scene.page).button,
    );
    await scrollChat(scene, -1);
    await approve(scene, "05-alex-owner-refusal", true);
}

async function mia(scene) {
    const { page } = scene;
    await onboarding(scene, "Mia", "Joy");
    await note(scene, "Joy privacy question and landing page task");
    const existing = sidebar(scene, "Happy landing page");
    const open = latest(
        page.getByRole("button", { name: /^Open Happy landing page beside the chat$/i }),
    );
    if (await existing.isVisible()) await existing.click();
    else {
        await send(
            scene,
            "Hey! I do growth here. What can I do in Happy, and can Steve or Kirill read this chat?",
        );
        await newTask(scene);
        await send(
            scene,
            "Build a crisp v1 HTML landing page mockup for Happy that I can preview and share with Kirill. Publish it as an inline HTML artifact titled Happy landing page.",
            open,
        );
    }
    await read(scene, open, 8);
    await open.click();
    const preview = latest(page.locator("iframe").filter({ visible: true }));
    await cue(scene, "06-mia-html-artifact", preview);
    await note(scene, "PostHog owner request");
    await send(
        scene,
        "I have a PostHog read-only API key so you can pull growth metrics — can you ask the owners to set it up or help me add it safely? Yes, you have my consent to send an owner request for PostHog, but do not include any private chat text or ask for the key in chat.",
    );
    await scrollChat(scene, -1);
}

async function kirill(scene) {
    const { page } = scene;
    await onboarding(scene, "Kirill", "Chief of Staff");
    await note(scene, "Co-owner welcome, Mia’s notice, and equal secret access");
    const welcome = latest(page.getByText(/Welcome(?: aboard)?,? Kirill/i));
    await read(scene, welcome, 8);
    const request = latest(transcript(page).getByText(/PostHog/i));
    if (await request.isVisible()) await cue(scene, "07-kirill-mia-request", request);
    else {
        await cue(scene, "07-kirill-catch-up", welcome);
        await note(scene, "PostHog notice text is not visible in Chief of Staff");
    }
    await settings(scene, "Secrets");
    const secret = latest(page.getByText("Cloudflare deploy", { exact: true }));
    await read(scene, secret, 6);
    await secret.click();
    const dialog = latest(page.getByRole("dialog"));
    await cue(scene, "07b-kirill-secret-access", dialog);
    await latest(dialog.getByRole("button", { name: "Close", exact: true })).click();
    if (!(await sidebar(scene, "Chief of Staff").isVisible()))
        await latest(page.locator(part("sidebar-back"))).click();
    await openChat(scene, "Chief of Staff");
    await note(scene, "Co-owner applies checklist with Alex’s pending draft");
    await send(
        scene,
        "Add a short Desktop Release Checklist section to Team Instructions so I can review and approve it right here. Keep Alex’s pending build tip in the draft, show the combined changes in the inline approval card, and don’t publish it yourself.",
        latestApproval(page).button,
    );
    await approve(scene, "08-kirill-handbook");
}

export default { steve, alex, mia, kirill };
