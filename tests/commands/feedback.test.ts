import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { feedbackCommand } from '../../src/commands/feedback';
import { VERSION } from '../../src/lib/version';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../helpers';

const mockPost = vi.fn(async (_path: string, _body: unknown) => ({
  data: { object: 'feedback', id: 'fb_abc123' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    post = mockPost;
  },
}));

describe('feedback command', () => {
  const restoreEnv = captureTestEnv();
  let errorSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.AI_AGENT = 'cursor';
    mockPost.mockClear();
  });

  afterEach(() => {
    restoreEnv();
    errorSpy?.mockRestore();
    exitSpy?.mockRestore();
    errorSpy = undefined;
    exitSpy = undefined;
  });

  it('sends the message with the cli source, cli version and agent', async () => {
    setupOutputSpies();

    await feedbackCommand.parseAsync(['--message', 'Batch send is confusing'], {
      from: 'user',
    });

    expect(mockPost).toHaveBeenCalledWith('/feedback', {
      message: 'Batch send is confusing',
      source: 'cli',
      metadata: { cli_version: VERSION, agent: 'cursor' },
    });
  });

  it('merges --metadata with the cli version and agent', async () => {
    setupOutputSpies();

    await feedbackCommand.parseAsync(
      [
        '--message',
        'Domain verify timed out',
        '--metadata',
        '{"command":"domains verify"}',
      ],
      { from: 'user' },
    );

    expect(mockPost).toHaveBeenCalledWith('/feedback', {
      message: 'Domain verify timed out',
      source: 'cli',
      metadata: {
        command: 'domains verify',
        cli_version: VERSION,
        agent: 'cursor',
      },
    });
  });

  it('outputs the feedback id as JSON when non-interactive', async () => {
    const spies = setupOutputSpies();

    await feedbackCommand.parseAsync(['--message', 'Great CLI'], {
      from: 'user',
    });

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({ object: 'feedback', id: 'fb_abc123' });
  });

  it('errors with missing_message when --message is absent', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() => feedbackCommand.parseAsync([], { from: 'user' }));

    expect(errorSpy.mock.calls.map((c) => c[0]).join(' ')).toContain(
      'missing_message',
    );
    expect(mockPost).not.toHaveBeenCalled();
  });

  it.each([
    ['not JSON', '{oops', 'invalid_json'],
    ['an array', '["a"]', 'invalid_metadata'],
    ['a string', '"text"', 'invalid_metadata'],
    ['null', 'null', 'invalid_metadata'],
  ])('errors when --metadata is %s', async (_label, metadata, code) => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      feedbackCommand.parseAsync(['--message', 'Hi', '--metadata', metadata], {
        from: 'user',
      }),
    );

    expect(errorSpy.mock.calls.map((c) => c[0]).join(' ')).toContain(code);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('runs with a stored sending-access key', async () => {
    setupOutputSpies();
    const tmpDir = mkdtempSync(join(tmpdir(), 'resend-test-'));
    mkdirSync(join(tmpDir, 'resend'));
    writeFileSync(
      join(tmpDir, 'resend', 'credentials.json'),
      JSON.stringify({
        active_profile: 'default',
        profiles: {
          default: {
            type: 'api_key',
            api_key: 're_sending_key',
            permission: 'sending_access',
          },
        },
      }),
    );
    process.env.XDG_CONFIG_HOME = tmpDir;
    process.env.RESEND_CREDENTIAL_STORE = 'file';
    delete process.env.RESEND_API_KEY;

    try {
      await feedbackCommand.parseAsync(['--message', 'Hi'], { from: 'user' });
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }

    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('errors with create_error when the API returns an error', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();
    mockPost.mockResolvedValueOnce(
      mockSdkError('Message is required', 'validation_error') as never,
    );

    await expectExit1(() =>
      feedbackCommand.parseAsync(['--message', 'Hi'], { from: 'user' }),
    );

    expect(errorSpy.mock.calls.map((c) => c[0]).join(' ')).toContain(
      'create_error',
    );
  });
});
