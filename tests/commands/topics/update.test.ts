import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { updateTopicCommand } from '../../../src/commands/topics/update';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../helpers';

const mockUpdate = vi.fn(async () => ({
  data: { id: 'top_abc123' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    topics = { update: mockUpdate };
  },
}));

describe('topics update command', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockUpdate.mockClear();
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

  it('calls SDK with id and name when --name is provided', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--name', 'Security Alerts'],
      { from: 'user' },
    );

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.id).toBe('top_abc123');
    expect(payload.name).toBe('Security Alerts');
    expect(payload.description).toBeUndefined();
  });

  it('calls SDK with id and description when --description is provided', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--description', 'Updated desc'],
      { from: 'user' },
    );

    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.id).toBe('top_abc123');
    expect(payload.description).toBe('Updated desc');
    expect(payload.name).toBeUndefined();
  });

  it('clears the description with an empty --description', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(['top_abc123', '--description', ''], {
      from: 'user',
    });

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toStrictEqual({ id: 'top_abc123', description: '' });
  });

  it('sends an empty description together with a new name', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--name', 'Newsletter', '--description', ''],
      { from: 'user' },
    );

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toStrictEqual({
      id: 'top_abc123',
      name: 'Newsletter',
      description: '',
    });
  });

  it.each([
    'public',
    'private',
  ])('updates only the visibility with --visibility %s', async (visibility) => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--visibility', visibility],
      { from: 'user' },
    );

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toStrictEqual({ id: 'top_abc123', visibility });
  });

  it('omits visibility when --visibility is not provided', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--name', 'Security Alerts'],
      { from: 'user' },
    );

    const payload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toStrictEqual({
      id: 'top_abc123',
      name: 'Security Alerts',
    });
  });

  it('rejects an invalid --visibility value', async () => {
    setNonInteractive();
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      updateTopicCommand.parseAsync(['top_abc123', '--visibility', 'hidden'], {
        from: 'user',
      }),
    );

    const output = stderrSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('Allowed choices are public, private');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('outputs JSON with id when non-interactive', async () => {
    spies = setupOutputSpies();

    await updateTopicCommand.parseAsync(
      ['top_abc123', '--name', 'Security Alerts'],
      { from: 'user' },
    );

    const output = spies.logSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(output);
    expect(parsed.id).toBe('top_abc123');
  });

  it('errors with no_changes when no update option is provided', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      updateTopicCommand.parseAsync(['top_abc123'], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('no_changes');
    expect(output).toContain('--name, --description, or --visibility');
  });

  it('does not call SDK when no_changes error is raised', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      updateTopicCommand.parseAsync(['top_abc123'], { from: 'user' }),
    );

    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('errors with auth_error when no API key', async () => {
    setNonInteractive();
    delete process.env.RESEND_API_KEY;
    process.env.XDG_CONFIG_HOME = '/tmp/nonexistent-resend';
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      updateTopicCommand.parseAsync(['top_abc123', '--name', 'Test'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('auth_error');
  });

  it('errors with update_error when SDK returns an error', async () => {
    setNonInteractive();
    mockUpdate.mockResolvedValueOnce(
      mockSdkError('Topic not found', 'not_found'),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      updateTopicCommand.parseAsync(['top_nonexistent', '--name', 'Test'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('update_error');
  });
});
