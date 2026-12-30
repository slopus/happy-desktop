# Unsigned Windows development build

This is an explicitly requested development-only Windows x64 package, not a
signed preview or production release. Its source version stays `0.0.0` and its
ZIP artifact name contains the full source commit. Windows may show an unknown-publisher
or SmartScreen warning. No signing identity or production release policy has
been changed; do not disable Windows security protections to install it.

The fork-only `windows-unsigned-dev.yml` workflow uses a standard GitHub-hosted
Windows runner, locked pnpm dependencies, and Electron Builder's `--dir` packaging
mode. It builds the complete Electron app: bundled renderer, main/preload code,
native dependencies, and the pinned Rust supervisor. The Happy Agent remains a
separately installed component, as in the normal desktop app.

There is no NSIS installer or installation step. The workflow launches `Happy.exe`
directly from the complete application directory on its disposable runner and
uses the existing hidden Electron smoke to verify the packaged welcome screen.
It also checks packaged JavaScript imports, required renderer resources, and
the app/supervisor's Windows x64 PE headers. This does not prove
installation or end-to-end operation on your own Windows computer.

Download the run's `happy-windows-unsigned-dev-app-x64-<source SHA>` ZIP artifact.
Extract the **whole ZIP** to a new folder and run `Happy.exe` there. Keep every
DLL, resource, locale and supervisor beside it in the original directory layout;
copying only the EXE will not work. No administrator installation is required.
The ZIP also contains `SHA256SUMS.txt` (every shipped file), `provenance.json`,
and the welcome screenshot. Check `Happy.exe` with PowerShell `Get-FileHash
-Algorithm SHA256` and compare it to both metadata files before running it.

This package retains the normal Happy application identity; it is **not a
isolated user-data profile**. Back up your existing program directory and user
data, retain the original program for rollback, and close Happy before running
this build. Extract into a separate directory rather than overwriting an
existing installation. No installation on your computer is performed by CI.
The development build is not published to an update feed. An official update
can replace its custom changes; do not accept an update during development
verification unless that replacement is intended.

The narrow push trigger is restricted to this workflow file on
`feature/ssh-project-cloning`, and the job is restricted to
`yanlong-li/happy-desktop`. It bootstraps the requested build without changing
the fork's default branch. There is no automatic build for other source edits,
pull requests, schedules, or the upstream repository. Manual dispatch is also
declared for use when GitHub exposes the workflow on the default branch.
Artifacts expire after 14 days; retain the verified package if needed longer.
