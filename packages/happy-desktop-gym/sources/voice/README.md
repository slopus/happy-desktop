# Cloud agent call gym

Run Chromium against the built Cloud renderer and a disposable cluster. The test exercises the real call bar, microphone capture, media encryption, WebTransport, decoding and playback. Its proxy and certificate pin are restricted to loopback. The gym leaves the app’s trust settings alone.

## Run

Start the fixture and the browser in the same network namespace. Use a short-lived fixture member and put its bearer in `HAPPY_GYM_CLOUD_TOKEN` for the driver process only. From the repository root, after installing the workspace dependencies, run the following commands.

```sh
pnpm build:cloud-web
node packages/happy-desktop-gym/sources/voice/run.mjs \
  --assets packages/happy-desktop-web/dist/cloud-web \
  --server "http://127.0.0.1:$API_PORT" \
  --fingerprint "$RELAY_CERT_SHA256_HEX" --wav "$PCM_WAV" \
  --title 'Ship the cache' --seconds 25 \
  --chromium "$CHROMIUM" --artifacts .context/voice-task
```

For Home, replace `--title 'Ship the cache'` with `--home` and use a separate output directory. Pass `--expect-client` to require the registered window header. The Node script is portable. When using it outside the repository, pass `--playwright` with an absolute path to an installed `playwright-core` package directory. If `--assets` is omitted, the script looks for `cloud-web` beside itself.

## Fixture

Use only an isolated test account and public fixture content in the captured UI. The member has finished onboarding and joined a visible task titled **Ship the cache**. Enable `agent_calls` and `voice_calls` in the server config, and `agentCalls` and `calls` in health, including the desktop bootstrap snapshot. The driver serves the page and `/auth/session` on an ephemeral port, then forwards `/v0` requests using the fixture bearer.

Use a P-256 relay certificate valid for up to 14 days. Supply the SHA-256 digest of its DER bytes as 64 hex characters, or pass `--cert` with a public PEM. The driver pins the local WebTransport connection and answers the development relay’s `/certificate.sha256` bootstrap.

Use an 8-second mono 400 Hz PCM WAV sampled at 48 kHz. Have a test provider detect the input over the relay and answer with a 900 Hz tone for 600 ms. Delay or repeat the first reply if needed to allow the browser to subscribe. The driver observes four 20 ms samples at the playback worklet output before checking mute, unmute, End, successful leave and microphone release. Speakers are muted. Check relay disconnect and provider input at the fixture.

For `--approve-open`, also enable client tools and seed **Release notes** as a visible second task with agent ID `notesagent`. Have the server send a confirmed `open_link` request for `happy://agents/notesagent` to the calling window with a 120-second approval timeout when the provider responds. After hearing the tone, the gym clicks **Allow once** only for that exact link. It checks the sidebar selection changed while the original call stayed live, then exercises controls as usual.

Screenshots and a sanitized `report.json` remain in the output directory. The report contains operation names, status codes, checks and aggregate media counters. On failure, inspect `stage`, `failed`, `after` and `interrupted.png`. The gym does not restart a failed call.

In approval mode, expect the same window to send the new focus to `/v0/calls/{id}/focus` and the server to return 204. The report checks the registered client matches the one that started the call without recording its value.

`timing.marks` gives Unix milliseconds from `performance.timeOrigin + performance.now()` at the renderer observation. `timing.node` uses the same clock formula for Playwright events. `timing.uncertainty` records the smallest observed round trip’s half-width and midpoint offset, the animation frame gap, the analyser’s window length and the poll gap at first detection. The media marks are the first microphone block, codec output callbacks, successful decryption and first matching analysis of the worklet output. They include event scheduling delay. The last one precedes physical speaker output. The driver never substitutes a calculated event for a missing observation.

`--hosted-speech` uses a supplied PCM WAV with “Open Release notes” starting three seconds in. The driver still connects only to the local test cluster and relay. This option implies `--approve-open` and checks for at least four observations of real playback above −50 dBFS RMS. It accepts a reply before or after approval. The first observed non-silent playback and its poll gap are reported. This measures audible output level, without interpreting the words. The WAV is played once. Supply a long enough silent tail for the response. The default timeout in this mode is 60 seconds.

## Cloud pricing fixture

The member’s GET `/v0/config` response and `/v0/bootstrap/desktop` must contain the same effective `config`. Supply `config.voicePlugins` and `config.agentVoice` with the selected entry. The default fixture is `{"pluginId":"elevenlabs_voice","name":"ElevenLabs Voice","provider":"ElevenLabs","enabled":true,"pricePerMinuteMicros":120000}`. Override the expected values with `--plugin-id` and `--price-micros` when testing another fixture. Use only a disposable account and test ledger. This gym explicitly confirms the displayed price and may spend that fixture’s credits.

The driver saves `consent.png`, checks the displayed amount, billing basis and rounding, and verifies the microphone and start endpoint are idle before accepting. Both POSTs include the plugin and price. A mismatch stops the test. `quoteRequested` records the first click. `buttonClick` records explicit consent.
