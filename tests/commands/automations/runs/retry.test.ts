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
  let errorSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockRetry.mockClear();
  });

  afterEach(() => {
    restoreEnv();
    errorSpy?.mockRestore();
    exitSpy?.mockRestore();
    errorSpy = undefined;
    exitSpy = undefined;
  });

  it('passes the automation and run ids to the SDK', async () => {
    setupOutputSpies();

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    expect(mockRetry).toHaveBeenCalledWith({
      automationId: 'auto-1',
      runId: 'run-1',
    });
  });

  it('outputs the returned run as JSON when non-interactive', async () => {
    const spies = setupOutputSpies();

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({ object: 'automation_run', id: 'run-2' });
  });

  it('says a new run started when the returned id differs', async () => {
    setInteractive();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    logSpy.mockRestore();
    expect(output).toContain('Retried as a new run: run-2');
  });

  it('says the run resumed when the returned id is the same', async () => {
    mockRetry.mockResolvedValueOnce({
      data: { object: 'automation_run', id: 'run-1' },
      error: null,
    });
    setInteractive();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    await retryAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    logSpy.mockRestore();
    expect(output).toContain('Run resumed: run-1');
  });

  it.each([
    [['--run-id', 'run-1'], 'missing_automation_id'],
    [['--automation-id', 'auto-1'], 'missing_run_id'],
  ])('errors when a flag is missing (%j)', async (args, code) => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(args, { from: 'user' }),
    );

    expect(errorSpy.mock.calls.map((c) => c[0]).join(' ')).toContain(code);
    expect(mockRetry).not.toHaveBeenCalled();
  });

  it('errors with retry_error when the run cannot be retried', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();
    mockRetry.mockResolvedValueOnce(
      mockSdkError(
        'This run was already retried.',
        'validation_error',
      ) as never,
    );

    await expectExit1(() =>
      retryAutomationRunCommand.parseAsync(
        ['--automation-id', 'auto-1', '--run-id', 'run-1'],
        { from: 'user' },
      ),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('retry_error');
    expect(output).toContain('This run was already retried.');
  });
});
