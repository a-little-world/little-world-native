# OTA updates

JS-only changes (app and `frontend/`) reach installed apps without a store release. The backend serves them ([`updates` app](https://github.com/a-little-world/little-world-backend/blob/main/back/updates/README.md), [expo-updates protocol](https://docs.expo.dev/technical-specs/expo-updates-1/)).

Apps check for an update ([`otaUpdates.ts`](../src/utils/otaUpdates.ts)):

- on launch
- when they return to the foreground
- when they join Wi-Fi
- when an API response names a new one in `X-Latest-Ota-Update`, up to a minute after publishing

They download in the background except on mobile data, offer to restart once downloaded ([update prompt](#update-prompt)) and otherwise apply the update at the next cold start.

## Which apps receive an update

An update only reaches builds with the same runtime version: the [fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/) of everything that goes into the native build (native modules, config plugins, `app.config.ts`, `environment.ts`, patches, …). After such a change, ship a store release first. Version and build numbers, npm scripts, `.gitignore` and `eas.json` are left out ([`fingerprint.config.js`](../fingerprint.config.js)).

## Publish

**Deploy the backend first** if the update needs backend changes. An update from `main` ships everything merged there, here and in the pinned `frontend/` commit, and the workflow can't tell whether the backend already supports it.

GitHub -> Actions -> **Run workflow**. The latest commit of the selected branch is published:

- **Production OTA Update** ([`ota-update.yml`](../.github/workflows/ota-update.yml)): from `main` or a [hotfix branch](#hotfix-while-main-has-native-changes).
- **Staging (Beta) OTA Update** ([`staging-ota-update.yml`](../.github/workflows/staging-ota-update.yml)): from any branch.

Inputs:

- `message`: what the update changes. Shown in the backend admin.
- `skipBuildCheck`: publish without checking for a matching EAS build, see below.
- `baseUrl`: the backend to publish to, without a trailing slash. Updates for another backend only reach builds made with its URL (**Build Application** with the same profile and `baseUrl`, `otaUpdates` on), it needs the same publish token and the commit isn't tagged. It receives that token, so only use backends we control.
- `uploadSourceMaps` (staging): upload the source maps to Sentry, as production always does. Without them, Sentry shows minified stack traces for the update.

Once [approved](../README.md#approvals), the workflow exports the bundles and publishes one update per platform. It then tags the commit `vX.Y.Z-ota.<run>` (production) or `vX.Y.Z-beta-ota.<run>` (staging), `X.Y.Z` being its app version. Afterwards:

- The backend serves it and notifies the security channel in Slack, with the message.
- The app reports the update's version (`APP_VERSION`) from then on. So it counts as that version for the store prompt and the minimum app versions.
- Sentry events keep the release of the installed binary and carry the `expo.updates.update_id` tag.

The workflow refuses to publish when no finished EAS build of that profile (`production` or `staging`) has the update's runtime version. It can't know whether that build is already in the stores: see [Production](../README.md#production), step 4. Builds made elsewhere, e.g. locally, are unknown to EAS: set `skipBuildCheck` for those and compare the runtime version yourself, as an update with another one reaches no app.

### Hotfix while `main` has native changes

An update from `main` then has another runtime version than the apps in the stores, so it wouldn't reach them.

1. Create `hotfix/<name>` from the tag the apps run: the last `vX.Y.Z-ota.<run>` for their runtime version, otherwise the version in the stores. Branching off the store version would undo later OTA updates.
2. Cherry-pick the fix. For a frontend fix, point `frontend/` to a pushed commit that has it.
3. Run **Production OTA Update** on the branch.

The fix must also be in `main`.

## Update prompt

The app asks the user to update in one dialog ([`ClientUpdateDialog`](../src/components/blocks/ClientUpdateDialog.tsx)); the backend reports outdated clients in the `X-Client-Update` response header:

| Situation                                      | Prompt                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| OTA update downloaded                          | Restart now (reloads in place) or later                                     |
| OTA update available on mobile data            | Download now, noting it uses mobile data, or later                          |
| Backend says required, OTA update available    | Download if needed and restart, no later                                    |
| Backend says available/required, no OTA update | Open the store (`storeUrls` in `environments/`), later only if not required |

**Later** snoozes optional prompts for 7 days on all the user's devices (web included). Updates still download (on mobile data once on Wi-Fi) and apply at the next cold start. No prompt shows during a call.

Apps and browser tabs that stay open also reload into a waiting update when the user returns after at least 30 minutes in the background, unless they are in a call. They stay on the page they were on, or the one a tapped notification opened.

## Force an update

For breaking backend changes and urgent fixes, set the oldest allowed clients in the backend Django admin -> **Updates** -> **Client minimums**. This can happen before the update is out, e.g. with the backend deploy: older clients are only told the update is required once they can get it.

| Minimum                                  | Clients      | Enforced                                                                               |
| ---------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| `frontend_api_level`                     | web          | tabs with an older build, as soon as the new one is deployed                           |
| `frontend_api_level`                     | iOS, Android | once the newest OTA update for their platform and runtime version has it               |
| `ios_app_version`, `android_app_version` | that app     | once the store has that version; until then the previous minimum isn't enforced either |

1. Raise `FRONTEND_API_LEVEL` in the frontend ([`clientUpdate.ts`](https://github.com/a-little-world/little-world-frontend/blob/main/src/features/stores/clientUpdate.ts)) as part of the change.
2. Set `frontend_api_level` to the same value. If native code changed, also set the app versions: apps with an older runtime version don't receive the OTA update.
3. Keep serving old clients until the minimums are enforced.

The **Refresh store versions** action (select the row) fetches the store versions right away instead of at the next hourly check. Versions are always those of the production apps.

## Roll back

Backend Django admin -> **Updates** -> **Updates** -> select update(s) -> action:

- **Republish**: devices switch to the selected (older) update.
- **Roll back**: devices switch to the bundle built into their binary.

Devices only move to updates newer than the one they run, so deleting or editing an update would not undo anything. Both actions publish a new one. It reaches apps like an update: they download it and switch at the next restart.

## Test locally

Test builds from [`build-application.yml`](../.github/workflows/build-application.yml) have updates turned off, so they keep the JS they were built with. To test updates:

1. Backend `.env`:
   - `DJ_EXPO_UPDATES_SIGNING_KEY`: the staging key, as the build below uses that profile (ask the team)
   - `DJ_EXPO_UPDATES_PUBLISH_TOKEN=dev-token`
   - `DJ_BASE_URL`: a URL the phone can reach, as links to the files are built from it
2. Start **Build Application** with profile `staging`, `otaUpdates` on and `baseUrl` = the `DJ_BASE_URL` URL. The URL is part of the runtime version.
3. Publish with the same base URL: `_scripts/publish_local_ota_update.sh <base-url>`. Run it without arguments for its options.

The dev backend deletes all OTA updates on start. Expo doesn't support OTA updates in development builds.

## Secrets

- Backend: see its [README](https://github.com/a-little-world/little-world-backend/blob/main/back/updates/README.md#settings).
- GitHub: `STAGING_UPDATES_PUBLISH_TOKEN`, `PRODUCTION_UPDATES_PUBLISH_TOKEN` (the backend's publish token), in the `deploy` environment.

Apps reject manifests not signed with the private key belonging to the certificate they were built with: `updatesCertificateFile` in [`environments/`](../environments), one each for production and staging. The dev app has none, so OTA updates are off in it. The backend must sign with the matching key. Only commit the certificates, never the private keys. Replacing a certificate needs a new build (a store release for production); builds with the old one keep accepting only the old key.
