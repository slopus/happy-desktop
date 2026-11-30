# Day 1 web recording

This is a Chromium recording harness for Happy Desktop’s Cloud Web build. It
captures the real UI and splices four acts. It does not start or seed the cluster,
patch the renderer, publish media, or run the native desktop/phone demo.

## Offline smoke

From the Desktop root, with the normal workspace dependencies installed:

```sh
pnpm --dir packages/happy-desktop-web build:cloud-web
mkdir -p .context/tmp .context/chromium-config
TMPDIR=.context/tmp XDG_CONFIG_HOME="$PWD/.context/chromium-config" \
  node scripts/onboarding-video/record.mjs smoke .context/day-1-smoke
```

The smoke shows the real signed-out screen for five seconds. Its edge returns
`{"signedIn":false}`; all other auth and API requests are refused, and Chromium
blocks external requests. Playwright comes from the repo’s desktop gym;
Chromium and FFmpeg default to `/usr/bin/chromium` and `/usr/bin/ffmpeg`.
`CHROMIUM` and `FFMPEG` override those executable paths. Use a fresh output
directory for each take. On Linux, keep `TMPDIR` short for Chromium's Unix socket.

## Sign in after the cluster is ready

1. Run the rebuilt single-instance gym at `--port-base 18240` with
   `DEV_AUTH_LOOPBACK_REDIRECT=http://127.0.0.1:4173/auth/callback` in the
   environment of `scripts/onboarding-gym/start-cluster.sh` in `happy-cluster`.
   That supplies the API on `18240` and `hc-dev-auth` on `18241`.
2. Build `happy-desktop-web` with `build:cloud-web` as above. The ordinary
   `pnpm dev:web` build is for the local Happy Agent, not this cluster.
3. Run `node scripts/onboarding-video/record.mjs serve 4173` in the same network
   namespace as the cluster. Open `http://127.0.0.1:4173` in Chromium, choose
   **Sign in**, and enter the username and password from the private
   `gym-env.json`. Use a fresh browser context per persona and sign in as Steve
   first. The gym identities are preassigned; it is not an invite redemption.

Cloud Web calls `/auth/login` at its own origin. The local edge starts an OAuth
authorization-code flow with PKCE and checks the callback's state against an
HTTP-only cookie. `hc-dev-auth` serves the actual sign-in form. The edge exchanges
the code and holds bearer/refresh credentials in memory. Chromium only gets a
random, HTTP-only session cookie; the renderer's own `/auth/session` and `/v0/*`
requests use that cookie, and the edge forwards the API calls (including SSE)
to the fixed loopback cluster. No tokens go into `localStorage` or Playwright
storage state. `happy://oauth/callback` is the native Electron path, not the
browser callback. The edge is dev-only and should never be put behind a public
proxy. Cluster WebSockets/native-only surfaces are outside this harness.

`ONBOARDING_CLUSTER_PORT` changes the cluster base; auth is always base + 1.
`ONBOARDING_VIDEO_PORT` changes the recorder's app port (default `4173`); register
the exact matching callback with dev-auth. Use `serve` for manual sign-ins or
`record` for a take; `record` already starts its own edge.

## Record after sign-in is confirmed

```sh
node scripts/onboarding-video/record.mjs record .context/day-1-take-1 \
  /private/gym-env.json /private/day-1-scenario.mjs
```

The scenario module exports a default object with async functions named
`steve`, `alex`, `mia`, `kirill`. Each gets `{ page, director, persona }`.
The harness signs in using the real form before starting capture; login fields
are not filmed. Each act gets its own isolated browser context, raw JPEG frames
and timing JSON, chapter, top-right badge, and encoded MP4. The final
`day-1.mp4` joins the four acts in the same order.

Drive the app with ordinary Playwright locators. Prefer names scoped to a
panel, conversation, or dialog, and wait for the resulting screen before its
reading hold. `director.click(locator, revealedLocator)` clicks and holds six
seconds once the result is visible. `director.type(composer, text, sendButton)`
types at a readable pace. `director.hold(4–8)` keeps the screen readable, including
for real cards, modals, HTML artifacts and the inline Handbook diff. Adapt
workspace names, labels and prompts to the actual take; the harness itself does
not declare any persona completed onboarding or any agent completed work.

For an agent turn, use `director.agentWait({ busy, done, progress })` with a
busy indicator, a turn-specific finished marker, and locators for the actual
streaming reply (exclude clocks). Gaps longer than five seconds with no reply
change and a visible busy indicator become 2.5-second **Agent working** cards.
Non-idle footage and the final reading hold stay at normal speed. Aim for 3–5
minutes of real work per act, for a 12–20 minute edit. Review the raw timeline
and final cut before selecting a take; don't assume the runtime can be met with
idle time.

Keep scenario inputs, gym credentials and raw takes private and out of Git.
Don't film secret values, provisioning tokens, API keys or account credentials;
stage those off camera. `record` performs real mutations through the UI, so only
use it against the intended disposable gym after its setup is confirmed.
