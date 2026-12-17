import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { retryAutomationRunCommand } from '../../../../src/commands/automations/runs/retry';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../../helpers';

const mockRetry = vi.fn(async () => ({
  data: { object: 'automation_run', id: 'run-2' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    automations = { runs: { retry: mockRetry } };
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

describe('automations runs retry command', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let logSpy: MockInstance | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockRetry.mockClear();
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

  it('retries the run with the automation and run ids', async () => {
    spies = setupOutputSpies();

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    expect(mockRetry).toHaveBeenCalledWith({
      automationId: 'auto-1',
      runId: 'run-1',
    });
  });

  it('outputs the retried run as JSON when non-interactive', async () => {
    spies = setupOutputSpies();

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({ object: 'automation_run', id: 'run-2' });
  });

  it('says the run was retried as a new run when the returned id differs', async () => {
    setInteractive();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    expect(output).toContain('Retried as a new run: run-2');
  });

  it('says the run resumed when the returned id is the same', async () => {
    mockRetry.mockResolvedValueOnce({
      data: { object: 'automation_run', id: 'run-1' },
      error: null,
    });
    setInteractive();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    expect(output).toContain('Run resumed: run-1');
  });

  it('errors with missing_automation_id when --automation-id is absent', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(['--run-id', 'run-1'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('missing_automation_id');
    expect(mockRetry).not.toHaveBeenCalled();
  });

  it('errors with missing_run_id when --run-id is absent', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(['--automation-id', 'auto-1'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('missing_run_id');
    expect(mockRetry).not.toHaveBeenCalled();
  });

  it('errors with auth_error when no API key', async () => {
    setNonInteractive();
    delete process.env.RESEND_API_KEY;
    process.env.XDG_CONFIG_HOME = '/tmp/nonexistent-resend';
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(
        ['--automation-id', 'auto-1', '--run-id', 'run-1'],
        { from: 'user' },
      ),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('auth_error');
  });

  it.each([
    ['validation_error', 'This run was already retried.'],
    [
      'run_quota_exceeded',
      "You have reached your plan's automation run limit.",
    ],
  ])('errors with retry_error when the API returns %s', async (name, message) => {
    setNonInteractive();
    mockRetry.mockResolvedValueOnce(mockSdkError(message, name));
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(
        ['--automation-id', 'auto-1', '--run-id', 'run-1'],
        { from: 'user' },
      ),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('retry_error');
    expect(output).toContain(message);
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });
});
