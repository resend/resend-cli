import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { stopAutomationCommand } from '../../../src/commands/automations/stop';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../helpers';

const mockStop = vi.fn(async () => ({
  data: { object: 'automation', id: 'auto-1', status: 'disabled' },
  error: null,
}));

const mockPost = vi.fn(async () => ({
  data: { object: 'automation', id: 'auto-1', status: 'draining' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    automations = { stop: mockStop };
    post = mockPost;
  },
}));

function setInteractive() {
  Object.defineProperty(process.stdin, 'isTTY', {
    value: true,
    writable: true,
  });
  Object.defineProperty(process.stdout, 'isTTY', {
    value: true,
    writable: true,
  });
  delete process.env.CI;
  delete process.env.GITHUB_ACTIONS;
  delete process.env.TERM;
}

describe('automations stop command', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let logSpy: MockInstance | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockStop.mockClear();
    mockPost.mockClear();
  });

  afterEach(() => {
    restoreEnv();
    spies?.logSpy.mockRestore();
    spies?.stderrSpy.mockRestore();
    logSpy?.mockRestore();
    errorSpy?.mockRestore();
    stderrSpy?.mockRestore();
    exitSpy?.mockRestore();
    spies = undefined;
    logSpy = undefined;
    errorSpy = undefined;
    stderrSpy = undefined;
    exitSpy = undefined;
  });

  it('stops the automation without a body when --drain is absent', async () => {
    spies = setupOutputSpies();

    await stopAutomationCommand.parseAsync(['auto-1'], { from: 'user' });

    expect(mockStop).toHaveBeenCalledWith('auto-1');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('sends drain: true in the body when --drain is passed', async () => {
    spies = setupOutputSpies();

    await stopAutomationCommand.parseAsync(['auto-1', '--drain'], {
      from: 'user',
    });

    expect(mockPost).toHaveBeenCalledWith('/automations/auto-1/stop', {
      drain: true,
    });
    expect(mockStop).not.toHaveBeenCalled();
  });

  it('outputs the disabled automation as JSON when non-interactive', async () => {
    spies = setupOutputSpies();

    await stopAutomationCommand.parseAsync(['auto-1'], { from: 'user' });

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({
      object: 'automation',
      id: 'auto-1',
      status: 'disabled',
    });
  });

  it('outputs the draining status as JSON when non-interactive', async () => {
    spies = setupOutputSpies();

    await stopAutomationCommand.parseAsync(['auto-1', '--drain'], {
      from: 'user',
    });

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({
      object: 'automation',
      id: 'auto-1',
      status: 'draining',
    });
  });

  it('says the automation is draining when the status is draining', async () => {
    setInteractive();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await stopAutomationCommand.parseAsync(['auto-1', '--drain'], {
      from: 'user',
    });

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    expect(output).toContain('Automation draining');
  });

  it('says the automation is disabled when draining finds no run in progress', async () => {
    mockPost.mockResolvedValueOnce({
      data: { object: 'automation', id: 'auto-1', status: 'disabled' },
      error: null,
    });
    setInteractive();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await stopAutomationCommand.parseAsync(['auto-1', '--drain'], {
      from: 'user',
    });

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    expect(output).toContain('Automation stopped. Status: disabled');
  });

  it('keeps the plain stopped message when --drain is absent', async () => {
    setInteractive();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await stopAutomationCommand.parseAsync(['auto-1'], { from: 'user' });

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    expect(output).toBe('Automation stopped');
  });

  it('errors with auth_error when no API key', async () => {
    setNonInteractive();
    delete process.env.RESEND_API_KEY;
    process.env.XDG_CONFIG_HOME = '/tmp/nonexistent-resend';
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      stopAutomationCommand.parseAsync(['auto-1'], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('auth_error');
  });

  it('errors with stop_error when the API returns an error', async () => {
    setNonInteractive();
    mockPost.mockResolvedValueOnce(
      mockSdkError(
        'The `drain` field must be a `boolean`.',
        'validation_error',
      ),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      stopAutomationCommand.parseAsync(['auto-1', '--drain'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('stop_error');
  });
});
