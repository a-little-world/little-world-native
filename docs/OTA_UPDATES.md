# OTA updates

JS-only changes (app and `frontend/`) reach installed apps without a store release. The backend serves them ([`updates` app](https://github.com/a-little-world/little-world-backend/blob/main/back/updates/README.md), [expo-updates protocol](https://docs.expo.dev/technical-specs/expo-updates-1/)). Apps check on launch, when they return to the foreground, when they join Wi-Fi and when an API response names a new update in `X-Latest-Ota-Update` within a minute of publishing ([`otaUpdates.ts`](../src/utils/otaUpdates.ts)). They download in the background except on mobile data, offer to restart once downloaded ([update prompt](#update-prompt)) and otherwise apply the update at the next cold start.

## Which apps receive an update

An update only reaches builds with the same runtime version: the [fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/) of everything that goes into the native build (native modules, config plugins, `app.config.ts`, `environment.ts`, patches, …). Version and build numbers, npm scripts, `.gitignore` and `eas.json` are left out ([`fingerprint.config.js`](../fingerprint.config.js)). After such a change, ship a store release first: the workflow refuses to publish when no finished store build of the environment has the update's runtime version.

Test builds from [`build-application.yml`](../.github/workflows/build-application.yml) have updates turned off, so they keep the JS they were built with. To test OTA updates, start it manually with `otaUpdates` on and `baseUrl` pointing at the backend that serves them. The URL is part of the runtime version, so updates for that build must be exported with the same one.

## Publish

GitHub -> Actions -> **OTA Update** -> **Run workflow**:

- `staging`: run on `main`.
- `production`: run on `production` or a release tag (`vX.Y.Z`).

The workflow exports the bundles, uploads the source maps to Sentry and publishes one update per platform. Sentry events carry the `expo.updates.update_id` tag.

## Update prompt

The app asks the user to update in one dialog ([`ClientUpdateDialog`](../src/components/blocks/ClientUpdateDialog.tsx)); the backend reports outdated clients in the `X-Client-Update` response header:

| Situation                                      | Prompt                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| OTA update downloaded                          | Restart now (reloads in place) or later                                     |
| OTA update available on mobile data            | Download now, noting it uses mobile data, or later                          |
| Backend says required, OTA update available    | Download if needed and restart, no later                                    |
| Backend says available/required, no OTA update | Open the store (`storeUrls` in `environments/`), later only if not required |

**Later** snoozes optional prompts for 7 days on all the user's devices (web included). Updates still download and apply at the next cold start. No prompt shows during a call.

Apps and browser tabs that stay open also reload into a waiting update when the user returns after at least 30 minutes in the background, unless they are in a call. They stay on the page they were on, or the one a tapped notification opened.

## Force an update

For breaking backend changes and urgent fixes, set the oldest allowed clients in the backend Django admin -> **Updates** -> **Client minimums**. This can happen before the update is out, e.g. with the backend deploy: older clients are only told the update is required once they can get it.

| Minimum                                  | Clients      | Enforced                                                                               |
| ---------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| `frontend_api_level`                     | web          | right away, so set it with or after the deploy                                         |
| `frontend_api_level`                     | iOS, Android | once the newest OTA update for their platform and runtime version has it               |
| `ios_app_version`, `android_app_version` | that app     | once the store has that version; until then the previous minimum isn't enforced either |

1. Raise `FRONTEND_API_LEVEL` in the frontend ([`clientUpdate.ts`](../frontend/src/features/stores/clientUpdate.ts)) as part of the change.
2. Set `frontend_api_level` to the same value. If native code changed, also set the app versions: apps with an older runtime version don't receive the OTA update.
3. Keep serving old clients until the minimums are enforced.

The **Refresh store versions** action (select the row) fetches the store versions right away instead of at the next hourly check. Versions are always those of the production apps.

## Roll back

Backend Django admin -> **Updates** -> select update(s) -> action:

- **Republish**: devices switch to the selected (older) update.
- **Roll back**: devices switch to the bundle built into their binary.

Devices only move to updates newer than the one they run, so deleting or editing an update would not undo anything. Both actions publish a new one.

## Secrets

- Backend: `DJ_EXPO_UPDATES_SIGNING_KEY` (base64 of the private key belonging to [`certs/expo-updates/certificate.pem`](../certs/expo-updates/certificate.pem)), `DJ_EXPO_UPDATES_PUBLISH_TOKEN`. Updates are off until both are set.
- Backend: `DJ_GOOGLE_PLAY_PUBLISHER_CREDENTIALS` (base64 of a Google service account key with Play Console access). Without it the Android store version stays unknown: no store prompt, and `android_app_version` is never enforced.
- GitHub: `STAGING_UPDATES_PUBLISH_TOKEN`, `PRODUCTION_UPDATES_PUBLISH_TOKEN` (the backend's publish token).

Apps reject manifests not signed with that key. Replacing the certificate needs a store release; builds with the old one keep accepting only the old key.
