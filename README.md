# Little World Native

Expo / React Native app for Little World (iOS, Android, web).

- Setup and day-to-day development: [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- Debugging: [DEBUGGING.md](docs/DEBUGGING.md)
- Releasing in the App Store / Play Store: [STORE_RELEASE.md](docs/STORE_RELEASE.md)
- OTA updates (JS changes without a store release): [OTA_UPDATES.md](docs/OTA_UPDATES.md)

## Repository layout

| Path                               | Contents                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------ |
| [`app/`](app)                      | Expo Router routes                                                       |
| [`src/`](src)                      | Native app code (components, API, store, translations)                   |
| `frontend/`                        | Submodule: [little-world-frontend], rendered as a DOM component          |
| `e2e_simulations/`                 | Submodule: [little-world-e2e-tests]                                      |
| [`modules/`](modules)              | Local Expo modules (`call-audio`)                                        |
| [`environments/`](environments)    | Per-variant native config (bundle ID, Firebase, Sentry)                  |
| [`environment.ts`](environment.ts) | Backend URL etc. for local development, synced into `frontend/` on start |

[little-world-frontend]: https://github.com/a-little-world/little-world-frontend
[little-world-e2e-tests]: https://github.com/a-little-world/little-world-e2e-tests

## Pull requests

Versioning and changelog are automated with [release-please](https://github.com/googleapis/release-please), which reads the **PR title** of each merged PR. Titles must follow [Conventional Commits](https://www.conventionalcommits.org/) (checked by [`lint-pr-title.yml`](.github/workflows/lint-pr-title.yml)).

### Title

```
<type>[optional scope]: <subject>
```

| Type                                                        | Release effect |
| ----------------------------------------------------------- | -------------- |
| `feat`                                                      | minor bump     |
| `fix`, `perf`                                               | patch bump     |
| `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style` | none           |

- Scope is optional and free-form, e.g. `fix(android):`
- Subject starts with a letter, imperative mood, no trailing period, ideally under 70 chars
- One type per PR. Split unrelated features and fixes into separate PRs.

```
feat: add automatic login on app start            # ok
fix(ios): correct keyboard avoidance on chat screen # ok
Update auth stuff                                 # no type
feat: Updated auth.                               # past tense, trailing period
```

### Description

- Becomes the body of the merge commit. Use it for context, test plan, screenshots.
- Optional footers go in the **last paragraph**, separated by one blank line, with nothing after them:

```
- add automatic login using a stored refresh token
- show field-specific login errors

BREAKING CHANGE: `legacyLogin()` was removed, use `login()` instead.
Closes #123
```

| Footer                    | Effect                      |
| ------------------------- | --------------------------- |
| `BREAKING CHANGE: <desc>` | major bump (case-sensitive) |
| `Closes #N` / `Fixes #N`  | closes the issue on merge   |

`feat!:` also marks a breaking change, but the footer is preferred since it describes what broke.

### Merging

Merge commits only (no squash/rebase). The merge commit uses the PR title as subject, so individual branch commits don't need conventional messages.

## Releases

Three variants, each a separate store app:

| Variant | Bundle ID                             | Distribution               |
| ------- | ------------------------------------- | -------------------------- |
| Dev     | `com.littleworld.littleworldapp.dev`  | local / ad-hoc only        |
| Beta    | `com.littleworld.littleworldapp.beta` | TestFlight + Play internal |
| Prod    | `com.littleworld.littleworldapp`      | App Store + Play Store     |

Beta and prod are independent tracks. A beta release does not touch `main` or bump the version.

### Store release or OTA update?

| Kind of change                                                                                                                                      | Release with                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Only JS/TS, translations or images, here or in `frontend/`                                                                                          | [OTA update](docs/OTA_UPDATES.md#publish) |
| Anything native: Expo SDK, packages with native code, `app.config.ts`, `environments/`, `modules/`, `plugins/`, `patches/`, app icon, splash screen | Store release                             |

|         | OTA update                                                                                                                                              | Store release                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Review  | none                                                                                                                                                    | Apple / Google                                                                               |
| Reaches | installed apps with the same runtime version: open ones within minutes, others when next opened                                                         | users through the stores. Older apps show a prompt with the store link once the store has it |
| Applied | downloaded in the background, applied at the next cold start or when returning after at least 5 minutes. On mobile data the app asks before downloading | users update the app                                                                         |
| Undo    | in the backend admin ([Roll back](docs/OTA_UPDATES.md#roll-back)), without a new release. Reaches apps like an update                                   | needs a new release                                                                          |

After a store release with a new runtime version, older apps keep working but no longer receive OTA updates made for the new one.

### Approvals

The secrets for building and publishing are in the GitHub environment `deploy`. Jobs using it wait until one of its reviewers approves them in the workflow run. Check the branch first, especially changes to workflows and scripts: approved jobs can read these secrets. For OTA updates, also check the backend URL in the title of the run: it receives the publish token.

A store or beta release needs two approvals: one for the builds, one for the submits and release files once both builds are done. Retried jobs need another one.

### Production

1. Merge PRs with conventional titles. release-please keeps a **Release PR** open that bumps `APP_VERSION` in [`app.config.ts`](app.config.ts) and updates [`CHANGELOG.md`](CHANGELOG.md).
2. Merge the Release PR. release-please tags the commit and publishes GitHub release `vX.Y.Z`.
3. [`production-release.yml`](.github/workflows/production-release.yml) builds both platforms (`production` EAS profile), uploads them to App Store Connect and the Play internal track, attaches the `.ipa`, `.aab` and a [signed APK](#verifying-the-android-apk) to the release and notifies Sentry.
4. Compare the runtime version of the new production build with the one of the version in the stores, per platform: the `Runtime Version` line of the output of the command below, or the Expo dashboard. Builds without one were made before OTA support and can't receive updates, so the first release needs the stores.

   ```bash
   pnpm exec eas build:list --build-profile production --status finished --limit <n>
   ```

   - Same: deploy the backend if needed, then run [**Production OTA Update**](docs/OTA_UPDATES.md#publish) on `main`. Releasing the build in the stores is then optional, but do it now and then so that new installs don't start with an old version.
   - Different: release it in the stores ([STORE_RELEASE.md](docs/STORE_RELEASE.md)).

   iOS and Android can differ. Then do both.

5. If older clients must update (breaking backend change, urgent fix), set the client minimums: [Force an update](docs/OTA_UPDATES.md#force-an-update).

`production-release.yml` can also be started manually (**Run workflow**, optional `baseUrl`) or by pushing to the `production` branch. Only use these if the Release PR or release-please is broken: they skip release-please, so there's no version bump, changelog entry or GitHub release (and no APK attached). The build number is derived from the version, so the stores reject a build of an already uploaded version.

### Beta

1. **Actions -> Staging (Beta) Release -> Run workflow** on `main` ([`staging-release.yml`](.github/workflows/staging-release.yml)).
2. Builds with the `staging` EAS profile (optional `baseUrl` input, default `https://stage.little-world.com`), submits to TestFlight + Play internal, attaches the `.ipa`, `.aab` and a signed APK to pre-release `vX.Y.Z-beta.<run>`.

Can be run any number of times between production releases.

JS-only changes can also be sent to installed beta apps with [**Staging (Beta) OTA Update**](docs/OTA_UPDATES.md#publish), on any branch.

### Version and build numbers

- **Version** (`APP_VERSION` in [`app.config.ts`](app.config.ts)): owned by release-please. Don't edit manually.
- **Build number** (iOS `CFBundleVersion`, Android `versionCode`): must strictly increase per upload.
  - Prod: derived from the version
  - Beta: CI run number (`EAS_BUILD_NUMBER`)

### Verifying the Android APK

Production and beta releases include a universal APK, built from the store AAB and signed with Little World's release key. Verify with `apksigner` (Android SDK build-tools):

```bash
apksigner verify --print-certs little-world_<version>-android.apk
```

Beta APKs are named `little-world_<version>-beta-android.apk`.

`Signer #1 certificate SHA-256 digest` must be:

```
50:A0:B0:9D:34:0F:12:7F:68:3B:0D:0F:00:82:4A:31:55:48:BF:24:AF:57:9A:27:94:8A:B4:2B:ED:C9:D3:FB
```

Play Store installs are signed by Google, the GitHub APK by us. Android only updates an app with a matching signature, so switching between the two requires uninstalling first.

## Translations

i18next, set up in [`src/i18n.ts`](src/i18n.ts). Two sources, merged at startup:

- **Shared** ([little-world-frontend-shared](https://github.com/a-little-world/little-world-frontend-shared/tree/main/src/translations)): strings used across all Little World apps. Add common strings there.
- **Local** ([`src/locale/en.json`](src/locale/en.json), [`src/locale/de.json`](src/locale/de.json)): app-specific strings only. Override shared keys.
