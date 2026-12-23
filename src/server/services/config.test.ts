import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadConfig = async (env: Record<string, string | undefined>) => {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  const { config } = await import('./config.ts');

  return config;
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(process, 'exit').mockImplementation((code) => {
    throw new Error(`process.exit(${code})`);
  });
});

describe('SMTP_URL validation', () => {
  it.each(['smtp://relay.example.org:587', 'smtps://you%40gmail.com:app-password@smtp.gmail.com:465'])('accepts %s', async (url) => {
    expect((await loadConfig({ SMTP_URL: url })).SMTP_URL).toBe(url);
  });

  it('treats an empty value as unset', async () => {
    expect((await loadConfig({ SMTP_URL: '' })).SMTP_URL).toBeUndefined();
  });

  it.each(['http://relay.example.org', 'not a url'])('fails start-up for %s', async (url) => {
    await expect(loadConfig({ SMTP_URL: url })).rejects.toThrow('process.exit(1)');
  });
});

describe('BLOCKED_MEDIA_TYPES', () => {
  it.each([undefined, '', ' '])('blocks nothing when it is %j', async (value) => {
    expect((await loadConfig({ BLOCKED_MEDIA_TYPES: value })).BLOCKED_MEDIA_TYPES).toEqual([]);
  });

  it('blocks the listed types, ignoring spaces and case', async () => {
    expect((await loadConfig({ BLOCKED_MEDIA_TYPES: ' Video/MXF , application/vnd.example+xml ' })).BLOCKED_MEDIA_TYPES).toEqual([
      'video/mxf',
      'application/vnd.example+xml',
    ]);
  });

  it.each(['.wav', 'wav', 'video/*', 'none', 'video/mxf,'])('fails start-up for %j, naming the setting', async (value) => {
    await expect(loadConfig({ BLOCKED_MEDIA_TYPES: value })).rejects.toThrow('process.exit(1)');
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('BLOCKED_MEDIA_TYPES');
  });
});

describe('LOGIN_REQUIRED', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['false', false],
    ['true', true],
  ])('%j means %j', async (value, expected) => {
    expect((await loadConfig({ LOGIN_REQUIRED: value })).LOGIN_REQUIRED).toBe(expected);
  });

  it.each(['yes', '1', 'TRUE', 'no'])('fails start-up for %j, naming the setting', async (value) => {
    await expect(loadConfig({ LOGIN_REQUIRED: value })).rejects.toThrow('process.exit(1)');
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('LOGIN_REQUIRED');
  });
});
