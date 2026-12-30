# Main releases to TestFlight

Railway deploys the backend automatically on commits to main through its existing
repository connection. The service must use the repository root and root
`railway.toml`, rather than the legacy `server/` Python source and watch filter.
The root Docker image runs both the TypeScript API and the generation worker;
either process failing restarts the service. Before deployment, it applies the
additive `recollect` and `recollect_boss` schemas without changing legacy tables.
The explicit pre-deploy entrypoint is `node --import=tsx scripts/setup-backend.mjs`.
It logs configuration, migration, and queue stages, with sanitized error codes and
messages on failure. It does not depend on shell environment assignments or npm
workspace working directories, and stops queue setup if migrations fail.
Set `NODE_ENV=production`, `PORT=8080`, `APPLE_BUNDLE_ID`, a strong
`ACCESS_TOKEN_SECRET`, and `ANTHROPIC_MODEL` on that service. It uses the existing
database and Anthropic key. No Railway token or GitHub deployment job is needed.

`.github/workflows/recollect-release.yml` checks each main push for mobile changes.
Main checks still run for backend-only pushes. App planning, version stamps,
Expo delivery, release tags and release notifications run only when the push
changes the app or its shared runtime/build dependencies.
It does not deploy Railway services, poll their status, check API health, or require
Railway tokens/service IDs. App release runs are serialized.

## Mobile changes and branch names choose the release

The scope job compares the exact push's `before` and head commits with local Git
and full history. It includes both sides of deletions/renames and does not rely
on a workflow path filter's limited file list. An invalid or unavailable comparison
fails the scope check and prevents app publication, while ordinary checks still run.

Mobile source, assets, local native modules, plugins, app/build configuration and
shared mobile workspaces count as app changes. The current shared workspaces are
`packages/contracts` and `packages/scheduler`; the check follows the app's workspace
dependency graph. Backend code in `apps/api`, `apps/worker`, `packages/db` and
`packages/ai`, benchmarks, tests, documentation, website files and release
orchestration changes skip app publication.

Root package changes are checked semantically: adding a benchmark script does not
release the app, while dependency settings, install/build hooks or build-tool
configuration can. The npm lockfile comparison follows dependencies reachable
from mobile, including nested installs and workspace links. A backend-only lock
update skips release when the mobile dependency tree stays the same.

A backend-only merge still deploys through Railway's existing main connection.
It creates no app version or release tag and sends no app-release notification.
It therefore leaves the next mobile version number available for an actual app
change. Website deployment remains through its existing CI/CD connection.

For changes that require an app release, merge a pull request into `main` using
one of these source branch names:

| Source branch | Delivery | Version example |
| --- | --- | --- |
| `enhancement/*` | OTA to the current compatible TestFlight binary | `2.0.0` → `2.1.0` → `2.2.0` |
| `feature/*` | Fresh native build and TestFlight submission | `2.2.0` → `3.0.0` |

The workflow resolves the merged PR from the exact main commit through GitHub's
API, including squash/rebase merges; commit messages and deleted branch refs are
not needed. Direct pushes containing mobile changes and other branch prefixes
stop with an actionable error. For these, explicitly dispatch on main with
`release_type=ota` or `native`. An explicit workflow dispatch bypasses the change
filter so a release can be retried or intentionally rebuilt without another app edit.

The version starts from `2.0.0`. After successful delivery, CI creates an annotated
`recollect/v<version>` Git tag on that main commit. Its JSON records the release
version, native version, delivery type, branch and commit. The latest successful
tag determines the next version. Failed runs do not consume a version; reruns of
an already successful commit skip delivery. Superseded commits cannot overwrite a
newer release. Do not edit/delete these release tags.

A native release always builds and submits, even if the code could use OTA. An
OTA requires a matching TestFlight native fingerprint. If an enhancement changes
native dependencies, permissions, widgets or SDKs, it fails explicitly; use a
`feature/*` branch or dispatch a native release. It never silently publishes an
incompatible OTA or switches the intended version bump.

## Identifying the version on your phone

Each main release shows its semantic version (for example `2.1.0`) and is also
stamped as `r<workflow run>.<attempt>-<short commit>`, for example `r14.1-80ce215`.
Retrying a failed release produces `r14.2-80ce215` with the same semantic version;
completed deliveries are skipped.
The label appears in the GitHub run summary, EAS build/update messages, TestFlight
release notes, **Privacy & help** on the sign-in screen, and **You → App version**. A failed run
does not make its label available on your phone; check the release job's result.

The App version panel shows the app version, the installed binary's build number,
the running release's commit and Expo update ID, and whether the code came from
the built-in bundle or OTA. The build number increments only for a new native
build. An OTA keeps that number and changes the release label after it is applied.
The first line shows the running JavaScript release version. The Native line shows
the binary's marketing version and build number. For example, release `2.2.0` can
run on native `2.0.0` build 2. A major release changes the native marketing version
as well, such as native `3.0.0` build 3. TestFlight's version changes only with a
native release.

In an installed release build, the app checks for compatible updates when you
return to it and every minute during an active session. Automatic checks share
one request with manual checks and back off while offline. Once downloaded, a
banner offers **Restart** and **Later** on any screen. Restart is always explicit;
save edits first. Choosing Later keeps the running version until a later restart.

**You → App version → Check for updates** also checks and downloads a compatible OTA. **Restart to apply update** starts the downloaded code. Until
restart, the displayed release still identifies the currently running code.
A check with no compatible OTA does not prove there is no newer native build;
install that through TestFlight and compare its release notes. Development builds
display their development status and do not offer OTA checks.

CI overwrites the tracked `apps/mobile/src/release-info.json` before uploading
the source to EAS. This JSON is imported into the JavaScript bundle, independently
of native configuration. CI verifies that changing only the minor release
version/stamp preserves the iOS fingerprint, and that changing the native major version changes it.
`apps/mobile/native-version.json` contains the checked-in `2.0.0` baseline; CI
hydrates it from the release plan before EAS computes fingerprints or builds.
For local/manual builds after a major release, use the native version recorded
in the latest successful release tag. Local source
has an explicit `local` placeholder; a manually built unstamped release is shown
as **Unversioned release** rather than implying it came from main.

`scripts/release-delivery.mjs` runs EAS CLI directly from GitHub Actions. For an
OTA, it computes the fingerprint using the `testflight` profile and requires a
completed store build with the same fingerprint, native version and channel.
The source branch selects OTA or native as described above. Native delivery waits
for EAS Build, then submits that exact build ID with EAS Submit and waits for
submission success. It does not use the EAS Workflows scheduler or its CI-minute
allowance. Separate EAS Build and Update service quotas still apply.
The first release needs a store build. The existing ad hoc
`preview` installation cannot serve as the TestFlight baseline.

OTA updates cover compatible JavaScript and assets. Native modules, SDK upgrades,
entitlements, widget code and native permissions need new binaries. With the
default Expo Updates behavior, updates download on launch and apply on a later
launch; OTA does not create a new TestFlight build number. Native builds must finish
Apple's processing. Keep API changes compatible with older installed runtimes.

## GitHub and Expo setup

Create a GitHub environment named `main` with these secrets:

| Secret | Purpose |
| --- | --- |
| `EXPO_TOKEN` | CI token for the personal `collectsoftware` Expo account |

Set the following variables in that same environment:

| Variable | Value |
| --- | --- |
| `API_URL` | Stable API HTTPS origin, without an `/api` suffix |
| `ASC_APP_ID` | Numeric Apple ID of this app in App Store Connect |

Missing Expo settings or a temporary API address stop app publication. CI pins
the API origin into each JavaScript release stamp, so a stale bundler environment
cannot redirect installed releases to a temporary preview tunnel. The numeric
Apple app ID is applied only in the native submission job after building; it must
not change fingerprinted `eas.json` before a build or OTA. CI also sets the public
API URL and `EXPO_PUBLIC_ENABLE_DEV_AUTH=false` in
Expo's `preview` environment. Database and AI credentials stay in Railway.

The app uses `@collectsoftware/recollect-ai`, project ID
`2d6f42f7-8c17-4f27-9c69-7ce868abdb74`. The `testflight` profile uses store
distribution, automatic build-number increments, the `testflight` channel, the
`preview` environment, SDK 57 and Node 24.21.0. Production remains a separate
channel. GitHub uploads the checked-out source with `eas build` or `eas update`;
an Expo GitHub integration is optional. Do not add a second direct EAS push trigger,
which would duplicate the app release workflow.

## Release notifications

Use one private Slack incoming webhook connected to the chosen workspace/channel.
Store its URL as the **repository secret** `SLACK_RELEASE_WEBHOOK`, so reporting
also works when checks fail before the main deployment job starts. Do not put the
URL in source, variables, release notes or chat. The webhook is channel-bound;
change the Slack app's connection if the destination changes.

The pipeline announces the release start after checks pass, then reports the final
result with version, source commit, GitHub run and Expo project links. A native
success says submitted to TestFlight; an OTA success says published. Failures in
checks, planning, delivery or tag recording are distinguished. An always-running
report job writes the result to GitHub's run summary as well. Missing Slack
configuration or a notification failure does not block deployment.

GitHub continues to wait for EAS to finish before recording a successful release
tag. This avoids announcing success when a queued build or Apple submission later
fails. GitHub orchestrates both cloud build and submission with the existing
`EXPO_TOKEN` and Expo-stored signing/submission credentials; no one needs to
download/upload the binary manually. The helper logs selected build/update IDs
without dumping CLI JSON that can contain signed artifact URLs. The app's update prompt uses
Expo's native download state, so no backend notification service is required.

## Apple setup and activation

Configure store credentials for both the app and widget extension:

```sh
cd apps/mobile
npm exec --yes --package=node@24 --package=eas-cli@24.12.1 -- eas credentials:configure-build --platform ios --profile testflight
```

Configure EAS's App Store Connect API key for unattended submissions and verify
`ASC_APP_ID`. Keep signing and Apple API credentials in EAS under personal Apple
team `KF8643NB33`. Complete Apple account agreements privately. Add yourself to an
internal TestFlight group with automatic distribution enabled. TestFlight does
not require iPhone UDID registration; App Store promotion is a separate step.

Once these connections are complete, merge the current TypeScript app and release
workflow into `main`. Configure required checks and branch protection. Feature
branches and PRs run checks; main runs deployment and app release.

If a native submission fails, retry the existing signed build before the next OTA
release. Use a clean release checkout, temporarily apply the App Store ID with
`ASC_APP_ID=<ASC_APP_ID> node scripts/release-pipeline.mjs configure-app`, then
from `apps/mobile` run `eas submit --platform ios --profile testflight
--id <EAS_BUILD_UUID> --non-interactive --wait`. Restore the original `eas.json`
after submission, before any later build or OTA. This uploads that exact binary
without incrementing its version or rebuilding. CLI 24.12.1 submission does not
accept `--json`; its waited exit status reports success/failure.
After verified delivery, record the original successful release plan with
`RELEASE_PLAN_FILE=<original-plan.json> node scripts/release-policy.mjs record`
from the repository root, so the next release continues from the delivered version.
A matching EAS binary alone does not prove TestFlight submission or
installation. Alternatively, manually dispatch the GitHub release workflow on
main with `release_type=native` to bump the major version, build and submit a fresh
binary. Failed app checks or Expo build/update/submission steps prevent release.

The commit SHA appears in Railway, EAS build and OTA messages. Use GitHub Actions and
EAS Build/Submit/Update dashboards to diagnose failed releases. The old
`apps/mobile/.eas/workflows/*.yml` files remain optional legacy workflows; they
consume EAS Workflows minutes and are not invoked by normal main releases. OTA rollback
does not undo SQLite/PostgreSQL migrations or restore records.

## Validation

```sh
node --test scripts/test-mobile-release-scope.mjs scripts/test-release-pipeline.mjs scripts/test-release-delivery.mjs scripts/test-release-metadata.mjs scripts/test-release-policy.mjs scripts/test-release-notifications.mjs
npm run typecheck
cd apps/mobile
npm exec --yes --package=node@24 --package=eas-cli@24.12.1 -- eas workflow:validate .eas/workflows/testflight-release.yml --non-interactive
```

References: [GitHub job dependencies and conditions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds),
[EAS Build from GitHub/other CI](https://docs.expo.dev/build/building-on-ci/),
[EAS Submit from CI](https://docs.expo.dev/submit/ios/),
[EAS Updates](https://docs.expo.dev/eas-update/how-it-works/).

The notification and update-prompt design is adapted from [Somethings’ release pipeline](https://blog.somethings.com/blog/release-pipeline), while preserving this app’s enhancement/minor and feature/major rules and single main-to-TestFlight flow.
