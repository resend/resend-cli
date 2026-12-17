import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { cancelAutomationRunCommand } from '../../../../src/commands/automations/runs/cancel';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../../helpers';

const mockCancel = vi.fn(async () => ({
  data: { object: 'automation_run', id: 'run-1', status: 'cancelled' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    automations = { runs: { cancel: mockCancel } };
  },
}));

describe('automations runs cancel command', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockCancel.mockClear();
  });

  afterEach(() => {
    restoreEnv();
    errorSpy?.mockRestore();
    stderrSpy?.mockRestore();
    exitSpy?.mockRestore();
    spies = undefined;
    errorSpy = undefined;
    stderrSpy = undefined;
    exitSpy = undefined;
  });

  it('cancels the run with the automation and run ids', async () => {
    spies = setupOutputSpies();

    await cancelAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    expect(mockCancel).toHaveBeenCalledWith({
      automationId: 'auto-1',
      runId: 'run-1',
    });
  });

  it('outputs the cancelled run as JSON when non-interactive', async () => {
    spies = setupOutputSpies();

    await cancelAutomationRunCommand.parseAsync(
      ['--automation-id', 'auto-1', '--run-id', 'run-1'],
      { from: 'user' },
    );

    const parsed = JSON.parse(spies.logSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual({
      object: 'automation_run',
      id: 'run-1',
      status: 'cancelled',
    });
  });

  it('errors with missing_automation_id when --automation-id is absent', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      cancelAutomationRunCommand.parseAsync(['--run-id', 'run-1'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('missing_automation_id');
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('errors with missing_run_id when --run-id is absent', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      cancelAutomationRunCommand.parseAsync(['--automation-id', 'auto-1'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('missing_run_id');
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('errors with auth_error when no API key', async () => {
    setNonInteractive();
    delete process.env.RESEND_API_KEY;
    process.env.XDG_CONFIG_HOME = '/tmp/nonexistent-resend';
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      cancelAutomationRunCommand.parseAsync(
        ['--automation-id', 'auto-1', '--run-id', 'run-1'],
        { from: 'user' },
      ),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('auth_error');
  });

  it('errors with cancel_error when the SDK returns an error', async () => {
    setNonInteractive();
    mockCancel.mockResolvedValueOnce(
      mockSdkError(
        'Only running or quota_exceeded runs can be cancelled',
        'validation_error',
      ),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      cancelAutomationRunCommand.parseAsync(
        ['--automation-id', 'auto-1', '--run-id', 'run-1'],
        { from: 'user' },
      ),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('cancel_error');
  });
});
