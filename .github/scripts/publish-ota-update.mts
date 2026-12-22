// Publishes an `expo export` output directory as an OTA update to the backend (updates app).
// Usage: BASE_URL=… UPDATES_PUBLISH_TOKEN=… [BUILD_PROFILE=…] [UPDATE_MESSAGE=…] [GITHUB_SHA=…] node publish-ota-update.mts <dist>
// Without BUILD_PROFILE (local builds) the store build check is skipped.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getConfig } from 'expo/config/index.js';

type Platform = 'android' | 'ios';
type ExportMetadata = {
  fileMetadata: Record<
    Platform,
    { bundle: string; assets: { path: string; ext: string }[] }
  >;
};

const [distDir] = process.argv.slice(2);
const {
  BASE_URL,
  UPDATES_PUBLISH_TOKEN,
  BUILD_PROFILE,
  UPDATE_MESSAGE = '',
  GITHUB_SHA = '',
} = process.env;
if (!distDir || !BASE_URL || !UPDATES_PUBLISH_TOKEN) {
  throw new Error(
    'Usage: BASE_URL=… UPDATES_PUBLISH_TOKEN=… [BUILD_PROFILE=…] node publish-ota-update.mts <dist>',
  );
}

const filesByHash = new Map<string, string>();

function assetReference(filePath: string, ext: string) {
  const absolutePath = path.join(distDir, filePath);
  const contents = readFileSync(absolutePath);
  const hash = createHash('sha256').update(contents).digest('base64url');
  filesByHash.set(hash, absolutePath);
  // devices reuse a stored asset with the same key, so it must change with the contents.
  // the launch bundle's file name doesn't; the others are named by this md5, which bundles load them by
  return {
    hash,
    key: createHash('md5').update(contents).digest('hex'),
    fileExtension: `.${ext}`,
  };
}

function runtimeVersion(platform: Platform): string {
  const output = execFileSync(
    'node_modules/.bin/expo-updates',
    ['runtimeversion:resolve', '--platform', platform],
    { encoding: 'utf8' },
  );
  return JSON.parse(output).runtimeVersion;
}

// an update for a runtime version no store build has would reach no one
function assertStoreBuildExists(
  buildProfile: string,
  platform: Platform,
  runtimeVersion: string,
) {
  const output = execFileSync(
    'node_modules/.bin/eas',
    [
      'build:list',
      '--platform',
      platform,
      '--build-profile',
      buildProfile,
      '--runtime-version',
      runtimeVersion,
      '--status',
      'finished',
      '--limit',
      '1',
      '--json',
      '--non-interactive',
    ],
    { encoding: 'utf8' },
  );
  if (JSON.parse(output).length === 0) {
    throw new Error(
      `No finished ${buildProfile} ${platform} build has runtime version ${runtimeVersion}: ` +
        'something native changed since the last store release (docs/OTA_UPDATES.md)',
    );
  }
}

const metadata: ExportMetadata = JSON.parse(
  readFileSync(path.join(distDir, 'metadata.json'), 'utf8'),
);
const updates = (Object.keys(metadata.fileMetadata) as Platform[]).map(
  platform => {
    const { bundle, assets } = metadata.fileMetadata[platform];
    const { hash, key } = assetReference(bundle, path.extname(bundle).slice(1));
    const platformRuntimeVersion = runtimeVersion(platform);
    if (BUILD_PROFILE) {
      assertStoreBuildExists(BUILD_PROFILE, platform, platformRuntimeVersion);
    }
    return {
      platform,
      runtimeVersion: platformRuntimeVersion,
      launchAsset: { hash, key },
      assets: assets.map(asset => assetReference(asset.path, asset.ext)),
    };
  },
);
const payload = JSON.stringify({
  message: UPDATE_MESSAGE,
  gitCommit: GITHUB_SHA,
  expoClient: getConfig('.', { isPublicConfig: true }).exp,
  updates,
});

const authorization = { Authorization: `Bearer ${UPDATES_PUBLISH_TOKEN}` };

function publish() {
  return fetch(`${BASE_URL}/api/updates/publish`, {
    method: 'POST',
    headers: { ...authorization, 'Content-Type': 'application/json' },
    body: payload,
  });
}

async function uploadAsset(hash: string) {
  const form = new FormData();
  form.append('file', new Blob([readFileSync(filesByHash.get(hash)!)]), hash);
  const response = await fetch(`${BASE_URL}/api/updates/assets`, {
    method: 'POST',
    headers: authorization,
    body: form,
  });
  if (!response.ok) {
    throw new Error(
      `Uploading ${filesByHash.get(hash)} failed: ${response.status} ${await response.text()}`,
    );
  }
  const { hash: storedHash } = await response.json();
  if (storedHash !== hash) {
    throw new Error(
      `Uploaded ${filesByHash.get(hash)}, but the backend stored ${storedHash}`,
    );
  }
}

let response = await publish();
if (response.status === 409) {
  const { missing }: { missing: string[] } = await response.json();
  console.log(`Uploading ${missing.length} new asset(s)`);
  for (const hash of missing) await uploadAsset(hash);
  response = await publish();
}
if (!response.ok) {
  throw new Error(
    `Publishing failed: ${response.status} ${await response.text()}`,
  );
}
for (const update of (await response.json()).updates) {
  console.log(
    `Published ${update.platform} update ${update.id} for runtime version ${update.runtimeVersion}`,
  );
}
