# OTA updates

JS-only changes (app and `frontend/`) reach installed apps without a store release. The backend serves them (`updates` app in little-world-backend, [expo-updates protocol](https://docs.expo.dev/technical-specs/expo-updates-1/)). Apps check on launch, when they return to the foreground, when they join Wi-Fi and when an API response names a new update in `X-Latest-Ota-Update` (within a minute of publishing) ([`otaUpdates.ts`](../src/utils/otaUpdates.ts)). They download in the background except on mobile data, offer to restart once downloaded ([update prompt](#update-prompt)) and otherwise apply the update at the next cold start. On S3 the backend stores update assets gzipped (storage `expo_updates`), about a third of their size.

## Which apps receive an update

An update only reaches builds with the same runtime version: the [fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/) of everything that goes into the native build (native modules, config plugins, `app.config.ts`, `environment.ts`, `eas.json`, patches, …). Version and build numbers, npm scripts and `.gitignore` are left out ([`fingerprint.config.js`](../fingerprint.config.js)). After such a change, ship a store release first: the workflow refuses to publish when no finished store build of the environment has the update's runtime version.

Test builds from [`build-application.yml`](../.github/workflows/build-application.yml) have updates turned off, so they keep the JS they were built with. To test OTA updates, start it manually with `otaUpdates` on and `baseUrl` pointing at the backend that serves them.

## Publish

GitHub -> Actions -> **OTA Update** -> **Run workflow**:

- `staging`: run on `main`.
- `production`: run on `production` or a release tag (`vX.Y.Z`).

The workflow exports the bundles, uploads the source maps to Sentry and publishes one update per platform. Sentry events carry the `expo.updates.update_id` tag.

## Update prompt

The app asks the user to update in one dialog ([`ClientUpdateDialog`](../src/components/blocks/ClientUpdateDialog.tsx)); the backend reports outdated clients in the `X-Client-Update` response header:

| Situation                                      | Prompt                                             |
| ---------------------------------------------- | -------------------------------------------------- |
| OTA update downloaded                          | Restart now (reloads in place) or later            |
| OTA update available on mobile data            | Download now, noting it uses mobile data, or later |
| Backend says required, OTA update available    | Download if needed and restart, no later           |
| Backend says available/required, no OTA update | Open the store (later only if not required)        |

**Later** snoozes optional prompts for 7 days on all the user's devices (web included). Updates still download and apply at the next cold start. No prompt shows during a call.

## Breaking backend changes

1. Deploy the backend so it still serves old clients.
2. Ship the client: web with that deploy, the app via OTA update (or a store release if native code changed).
3. Raise the minimum in the backend Django admin -> **Updates** -> **Client minimums**: `frontend_api_level` (`FRONTEND_API_LEVEL` in the frontend) or `app_version`. Older clients are then told the update is required (within a minute).

`app_version` can't exceed the store version, or no app could meet it. **Refresh store versions** fetches them right away instead of at the next hourly check.

## Roll back

Backend Django admin -> **Updates** -> select update(s) -> action:

- **Republish**: devices switch to the selected (older) update.
- **Roll back**: devices switch to the bundle built into their binary.

Devices only move to updates newer than the one they run, so deleting or editing an update would not undo anything. Both actions publish a new one.

## Secrets

- Backend: `DJ_EXPO_UPDATES_SIGNING_KEY` (base64 of the private key belonging to [`certs/expo-updates/certificate.pem`](../certs/expo-updates/certificate.pem)), `DJ_EXPO_UPDATES_PUBLISH_TOKEN`. Updates are off until both are set.
- GitHub: `STAGING_UPDATES_PUBLISH_TOKEN`, `PRODUCTION_UPDATES_PUBLISH_TOKEN` (the backend's publish token).

Apps reject manifests not signed with that key. Replacing the certificate needs a store release; builds with the old one keep accepting only the old key.
