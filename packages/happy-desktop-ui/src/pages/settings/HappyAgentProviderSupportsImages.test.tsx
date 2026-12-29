import { useState } from "react";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentProviderTokenDialog,
    type HappyAgentProviderAddFlow,
} from "./HappyAgentProviderAddDialog";

const noop = () => undefined;
const FLOWS: readonly HappyAgentProviderAddFlow[] = [
    { kind: "apiKey", vendor: "openai" },
    { kind: "apiKey", vendor: "anthropic" },
];

function Fixture(props: { readonly endpointImages: boolean }) {
    const [flow, setFlow] = useState(FLOWS[0]!);
    const [endpoint, setEndpoint] = useState("");
    const [supportsImages, setSupportsImages] = useState(false);
    return (
        <div style={{ position: "relative", height: "860px", width: "720px" }}>
            <HappyAgentProviderTokenDialog
                auth="default"
                endpoint={endpoint}
                endpointImages={props.endpointImages}
                endpoints
                flow={flow}
                flows={FLOWS}
                label=""
                onApiKeySubmit={noop}
                onAuthChange={noop}
                onAwsKeysSubmit={noop}
                onClose={noop}
                onEndpointChange={setEndpoint}
                onFlowSelect={setFlow}
                onLabelChange={noop}
                onSetupTokenSubmit={noop}
                onSignInCodeSubmit={noop}
                onSignInStart={noop}
                onSupportsImagesChange={setSupportsImages}
                phase="idle"
                subject="Research"
                supportsImages={supportsImages}
                teamRoutingEditable
                title="Add token"
            />
        </div>
    );
}

const control = () => page.getByRole("checkbox", { name: "Supports images" });

it("asks an OpenAI key with an endpoint of its own whether it makes images", async () => {
    const view = createRenderer();
    view.render(() => <Fixture endpointImages />, { width: 760, height: 900 });
    await view.ready();
    expect(control().query()).toBeNull();
    await page.getByRole("textbox", { name: "Endpoint" }).fill("https://llm.example.com/v1");
    await expect.element(control()).not.toBeChecked();
    await page.getByText("Supports images", { exact: true }).click();
    await expect.element(control()).toBeChecked();
    // The line under it starts where the label does.
    const label = page.getByText("Supports images", { exact: true }).element();
    const hint = document.getElementById(control().element().getAttribute("aria-describedby")!)!;
    const range = document.createRange();
    range.selectNodeContents(hint);
    expect(range.getBoundingClientRect().left).toBeCloseTo(label.getBoundingClientRect().left, 1);
    // Anthropic's keys make none, whatever their endpoint.
    await page.getByRole("radio", { name: "Claude" }).click();
    await expect.element(page.getByRole("textbox", { name: "Endpoint" })).toBeVisible();
    expect(control().query()).toBeNull();
});

it("asks nothing where the server takes no answer", async () => {
    const view = createRenderer();
    view.render(() => <Fixture endpointImages={false} />, { width: 760, height: 900 });
    await view.ready();
    await page.getByRole("textbox", { name: "Endpoint" }).fill("https://llm.example.com/v1");
    await expect.element(page.getByRole("button", { name: "Add header" })).toBeVisible();
    expect(control().query()).toBeNull();
});
