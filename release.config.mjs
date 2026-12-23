import { DEFAULT_COMMIT_TYPES } from 'conventional-changelog-conventionalcommits';

const deps = { type: 'chore', scope: 'deps', section: 'Dependencies' };

const presetConfig = {
  // The first match wins, so chore(deps) has to come before chore
  types: DEFAULT_COMMIT_TYPES.flatMap((entry) => (entry.type === 'chore' ? [deps, entry] : [entry])),
};

/**
 * @type {import('semantic-release').GlobalConfig}
 */
export default {
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        preset: 'conventionalcommits',
        presetConfig,
        releaseRules: [{ type: 'chore', scope: 'deps', release: 'patch' }],
      },
    ],
    [
      '@semantic-release/release-notes-generator',
      {
        preset: 'conventionalcommits',
        presetConfig,
      },
    ],
    '@semantic-release/changelog',
    [
      '@semantic-release/npm',
      {
        npmPublish: false,
      },
    ],
    '@semantic-release/github',
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md', 'package.json'],
      },
    ],
  ],
};
