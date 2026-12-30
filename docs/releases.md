# Requested previews

Release requests default to preview; production must be explicit. The release
workflow computes the version (see [Versions](#versions)); an agent writes
user-facing Markdown notes covering every included commit. Do not choose or type a
version, and do not ask the person for one. Merging to `main` no longer deploys the
hosted renderer; all previews are explicitly requested.

Validation uses one depth flag for the same stability tests and gyms. Before a
preview, run `pnpm --dir packages/happy-desktop-ui test --depth=cheap` and
`pnpm --dir packages/happy-desktop-gym test:playwright --depth=cheap`. Before
production, run both commands with `--depth=full`. Cheap is the local default;
full runs all three browser engines, the certified interaction seed matrix and
20 repetitions of its concurrent stress schedule. Neither command changes the
remote CI skip or dispatches a release. Electron gym commands read the same
`HAPPY_TEST_DEPTH=cheap|full` environment variable; use cheap for previews and
full for production when running the affected workloads.

Before choosing production, check that the user explicitly requested a production or stable
release for this product in the current task. A generic "release" or "ship" request defaults to
preview; permission to push does not authorize production. An existing explicit request is
sufficient, so do not ask for redundant confirmation.

Use the candidate ourselves in the affected workflows for at least a brief soak before releasing
it to production. Passing tests or CI alone does not count as that use. If it has not been used,
keep it in preview and explain what still needs to be tried. No fixed soak duration or previously
published preview is required.

For Agent/native versions, inspect GitHub releases and tags. A renderer preview
claims its version's tag but publishes no GitHub Release; inspect
`gh run list --workflow local-web-pages.yml`, where successful deployments identify
what shipped and each run's summary names its version.

| Request                  | Dispatch from `main`                                                                  | Delivery                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Happy Agent preview      | Agent repository's `release-happy-agent.yml`: version, release_notes, prerelease=true | Agent binaries for Nightly                                                                                                  |
| Desktop native preview   | `desktop-release.yml`: release_notes, prerelease=true                                 | Signed macOS arm64/x64 and Windows x64 standard and Nightly apps, standard Linux x64/arm64 AppImages, and updater manifests |
| Nightly native preview   | `desktop-release.yml`: as above, plus nightly_only=true                               | Signed macOS and Windows Nightly apps, `nightly-mac.yml` and `nightly.yml` only                                             |
| Desktop renderer preview | `local-web-pages.yml`: release_notes                                                  | Hosted renderer at `https://local.app.happy.engineering` only                                                               |

Each workflow validates and builds the requested source, then publishes in the same
run. No prepare/publish coordinator, bump-after-build commit, or artifact promotion
is needed. Versions are embedded without changing source manifests. Native
previews keep signing, notarization, verification, and checksum manifests; they do
not replace GitHub's latest stable release. Existing release tags/assets must not
be overwritten. Renderer metadata contains the version and full source SHA; notes
and identity are recorded in the workflow summary. A renderer request never ships
a native app or switches the Agent binary.

For combined releases, follow the [cross-project sequence in Happy Agent's release
master plan](https://github.com/slopus/happy-agent/blob/main/master-plans/25-releases.md).
After any required SDK is published and pinned, prepare and dispatch requested
Agent, native Desktop, and renderer previews independently in parallel. Desktop
does not bundle the Agent binary, so its macOS and Windows previews do not wait for Agent
publication or artifact verification. Windows still installs, signature-checks, and
boots the newest Agent on the release's channel: stable for a stable Desktop, the
newest stable or preview for a preview. Report completion of a combined release after each
requested workflow and any required matching Agent version are verified.

Desktop ships its personal computer supervisor inside the native app. The build
hook in `packages/happy-desktop-electron/build/bundle-supervisor.mjs` pins the
source commit. Land that commit in `slopus/happy-supervisor` before building on
CI. Packaging needs Git, tar and Rust with Cargo. It compiles the locked binary
for the target architecture before signing the app. An adjacent `happy-supervisor`
checkout can supply the same commit for local builds. Use `pnpm --dir
packages/happy-desktop-electron build:supervisor` to prepare a development build.
The app never fetches or switches supervisor versions at runtime. A renderer
release cannot change the executable or the bundled permission sheet.
Desktop displays the sheet as a separate, sandboxed view above the main window.
It uses local HTML and CSS with JavaScript, preload scripts and network access
disabled. The host intercepts the form submission and checks for recent input
in that view. There is no approval method in the app renderer’s bridge.

Deploy the matching Cluster support before distributing Desktop. Both ends
require the personal access protocol to run commands or open ports. Users can
review or reset a decision in the native **Happy → Computer access** menu. A
reset stops active commands and ports for that server. Approval is scoped to
the signed-in member and the registered computer. Permanent denial survives
removing and re-adding the computer for that member.

When a fix in the release came from someone outside the team, end the notes with a
`## Thanks` section: one line per person, their linked `@login`, what they gave, and the
issue or pull request. GitHub notifies everyone a release mentions, so include it only when
the person who asked for the release has approved those names. Happy Agent's short notes files
carry the same people for the update card; see its release-agent skill.

Use `gh workflow run ... --ref main` with
`-F release_notes=@.context/release-notes.md` (the `@` reads the file contents).
Desktop and renderer workflows compute their version, so pass no `version`; the Agent
workflow takes the version its own release instructions describe.
For Agent/native previews also pass `-F prerelease=true`; renderer has no such input.
A request for Happy Nightly alone also passes `-F nightly_only=true`: the run then
builds, signs, notarizes, and publishes only the macOS and Windows Nightly apps and
their manifests, with no Linux AppImages, and refuses to start unless it is a
preview. Standard installs skip such a release, because their update feed only considers releases carrying their
platform's manifest (`latest-mac.yml` on macOS, `latest.yml` on Windows,
`latest-linux.yml` on Linux x64, `latest-linux-arm64.yml` on Linux arm64).
Watch with `gh run watch`, and read back the
release notes, version, and assets before reporting success. For renderer previews,
verify Pages succeeded and the deployed `local-web-version.json` matches the build.
Do not create native release tags locally, push, restart an app, or deploy merely
because release tooling was changed.

Immediately before dispatching production, verify both the explicit user request for this product
and our actual use of this candidate. Native production uses the same workflow with
`prerelease=false`, which computes the stable `YYYY.M.C`, shipping both app flavors on macOS and Windows.
Windows installers are always Azure-signed (see `windows-release-ci.md`) and retain
their installed-app and Agent checks. Windows previews run only the Electron host's
tests, since the macOS verify job runs the full suite on the same commit first; stable
Windows runs the full suite. Native previews ship both app flavors on macOS and Windows unless `nightly_only` is set. Standard bundles its renderer, so
production renderer delivery requires explicit native-release scope.

Every app flavor defaults to stable Agent/native updates. Settings → General →
Updates → Preview updates explicitly opts into supported numbered preview releases
as well as stable releases. The preference is persisted on this machine and takes
effect without a restart. Turning it off removes preview offers, disarms pending
native installs, and does not downgrade an installed version. Native updates retain
the installed app flavor; the setting does not change Nightly's hosted renderer.
Existing Agent activation/drain controls,
native install-on-quit/install action, and compatibility guards remain unchanged.
Ship an initial stable native update so older Nightly hosts gain preview support;
a hosted renderer refresh cannot update Electron host code.

## Versions

Desktop versions are CalVer: `YYYY.M.C` for a stable release and
`YYYY.M.C-preview.N` for a preview. The month is not zero-padded (`2026.9.3`, never
`2026.09.3`), because a leading zero is not a semantic version and electron-updater
rejects it. Year and month are UTC at release time.

- C counts stable releases: the current month's highest stable C plus one, else 1.
- A preview previews the next stable C, and N is one more than the highest N already
  taken for that `YYYY.M.C`, else 1. Native and renderer previews share N.
- November 2026, for example: `2026.11.1-preview.1`, `2026.11.1-preview.2`, stable
  `2026.11.1`, then `2026.11.2-preview.1`. If December starts before `2026.11.2`
  ships, the next preview is `2026.12.1-preview.1`.

`scripts/release/desktopVersion.mjs next stable|preview` computes the version from the
`vYYYY.M.*` tags after fetching them; legacy `v0.0.x` tags are ignored. Both release
workflows run it, and a `version` input, when given, must equal its answer. A
renderer preview claims its tag before building, so a native release that was
building at the time fails at publish and asks to be re-dispatched. Source manifests
stay at the `0.0.0` development version; only release builds stamp a real one.

Every CalVer version is newer than every `0.0.x` one, and the update feed already in
installed apps still finds GitHub prereleases carrying a `-preview.N` version, so
existing installs on either channel and flavor move onto CalVer releases with no
bridging release.

## Homebrew and Linux

The standard desktop app is also distributed through `slopus/homebrew-tap`:

```sh
brew install --cask slopus/tap/happy
```

Stable and preview native releases additionally build standard Linux x64 and arm64
AppImages on native Ubuntu runners, named `Happy-<version>-<arch>.AppImage` with
the release version embedded, as on Windows. A Nightly-only preview builds none,
because Linux has no Nightly flavor. `build-linux.yml` boots each actual AppImage
with a disposable profile and asserts that its packaged Electron renderer reaches
the welcome screen, saving a screenshot. It also checks that the updater manifest
names that exact AppImage, version, size and SHA-512. Publishing is gated on both
architectures and requires both AppImages and both manifests. All macOS signing and
Windows checks remain unchanged.

### Linux auto-update

The AppImage updates itself through the same updater, Settings and Preview updates
switch as macOS and Windows. Versions up to 2026.12.7 cannot: their users install a
newer AppImage once, by hand or with `brew upgrade --cask happy`.

- **Install.** The new AppImage replaces the running one at the same path in one
  rename, after it is completely on disk beside it. The file keeps its name, even one
  that holds an older version, so launchers, links and the Homebrew command keep
  working. The copy is checked against the manifest's SHA-512 again just before the
  rename. A failure leaves the old file as it was.
- **Restart.** Happy starts again after the old process has exited, with the switches
  it was started with, such as `--no-sandbox`. A plain quit installs a ready update
  without reopening Happy, as on the other platforms.
- **Copies that cannot update.** An extracted or repackaged app, or an AppImage whose
  file or folder is not writable, never checks. Settings says it cannot update itself
  instead of calling it up to date.
- **Trust.** Linux AppImages are not signed. The updater trusts HTTPS, the GitHub
  release and the SHA-512 in its manifest. That catches a damaged or swapped download,
  but not someone who can publish releases, which macOS and Windows signing does.
- **Homebrew.** Both may replace the file. If something else replaced it while Happy
  ran, a waiting update is dropped and that file is kept. The Linux cask does not
  declare `auto_updates`, so `brew upgrade` still installs the latest stable version,
  including over a newer preview, which Happy then offers again.

The tap's hourly update reads the latest stable GitHub release, pins each
artifact's SHA-256, and tests Homebrew installation, packaged app boot, and
uninstall on every supported OS/architecture before committing the new cask.
After GitHub publication, the stable Desktop workflow waits up to 75 minutes
for the tap's published cask to match the release version. The wait is read-only
and requires no cross-repository secret. Previews leave the cask alone.

To start the tap update immediately after stable GitHub publication:

```sh
gh workflow run update-happy.yml --repo slopus/homebrew-tap --ref main
```

If the Homebrew verification job times out, the GitHub release is already live.
Check the tap run, fix and rerun it as needed, then rerun the failed Homebrew
verification job. Do not dispatch another Desktop release to retry the cask.
If a newer stable release superseded this one and Homebrew already installs
that version, the verification reports the newer release without a rollback.
Never disable Gatekeeper or remove quarantine to make a cask pass. Linux CI's
Chromium sandbox override and its software compositing (`--disable-gpu`, because
the GPU-less runner's software GL fails the welcome capture on a cold launch) are
test-runner-only, not part of the cask or shipped app.

## macOS Universal Links

The standard macOS app opens `https://link.happy.page/#1/<instanceId>/…` share links
directly when the release has a Developer ID provisioning profile for
`com.slopus.happy` with Associated Domains enabled. The repository secret
`MACOS_PROVISIONING_PROFILE_BASE64` (the base64 `.provisionprofile`) turns it on;
without it the app is signed as before, without Universal Links. Nightly has no
profile and never claims the domain.

`scripts/release/macUniversalLinks.mjs` refuses a profile that is not Developer ID,
names another App ID or team, lacks Associated Domains, or has expired, and warns
30 days before expiry. After signing it reads the app back: the embedded profile,
the signing certificate the profile names, and the entitlements on the main app
alone. A mismatch there would stop the app from launching for everyone the
updater reaches, so a failure fails the release. The association file itself is
served by `slopus/happy-link` (`link.happy.page/src/wellKnown.ts`).
