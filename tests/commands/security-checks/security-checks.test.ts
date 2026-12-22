import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { listSecurityCheckFindingsCommand } from '../../../src/commands/security-checks/findings';
import { getSecurityCheckCommand } from '../../../src/commands/security-checks/get';
import { listSecurityChecksCommand } from '../../../src/commands/security-checks/list';
import { recheckSecurityChecksCommand } from '../../../src/commands/security-checks/recheck';
import { renderFindingsTable } from '../../../src/commands/security-checks/utils';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../helpers';

const check = {
  object: 'security_check',
  id: 'api_keys.recently_used',
  severity: 'low',
  status: 'failed',
  name: 'API key usage',
  description: 'Nobody used these keys in the last 30 days.',
  criteria: 'API keys should have been used in the last 30 days.',
  dashboard_url: 'https://resend.com/api-keys',
  updated_at: '2026-12-10 03:00:00+00',
  status_changed_at: '2026-12-03 03:00:00+00',
  finding_count: 1,
};

const findings = {
  object: 'list',
  has_more: false,
  data: [{ object: 'api_key', id: 'key-id-1', name: 'Production' }],
};

const mockList = vi.fn(async () => ({
  data: { object: 'list', has_more: false, data: [check] },
  error: null,
}));
const mockGet = vi.fn(async () => ({ data: check, error: null }));
const mockListFindings = vi.fn(async () => ({ data: findings, error: null }));
const mockRecheck = vi.fn(async () => ({
  data: { object: 'security_check_recheck' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    securityChecks = {
      list: mockList,
      get: mockGet,
      recheck: mockRecheck,
      findings: { list: mockListFindings },
    };
  },
}));

describe('security-checks commands', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockList.mockClear();
    mockGet.mockClear();
    mockListFindings.mockClear();
    mockRecheck.mockClear();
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

  function lastJson(): Record<string, unknown> {
    const output = (spies?.logSpy.mock.calls[0] as unknown[])[0] as string;
    return JSON.parse(output);
  }

  it('lists security checks as JSON when non-interactive', async () => {
    spies = setupOutputSpies();

    await listSecurityChecksCommand.parseAsync([], { from: 'user' });

    expect(mockList).toHaveBeenCalledTimes(1);
    const parsed = lastJson();
    expect(parsed.object).toBe('list');
    expect(parsed.data).toEqual([check]);
  });

  it('errors with list_error when security checks are off for the team', async () => {
    setNonInteractive();
    mockList.mockResolvedValueOnce(
      mockSdkError('The requested endpoint does not exist.', 'not_found'),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      listSecurityChecksCommand.parseAsync([], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('list_error');
  });

  it('gets one security check by ID', async () => {
    spies = setupOutputSpies();

    await getSecurityCheckCommand.parseAsync(['api_keys.recently_used'], {
      from: 'user',
    });

    expect(mockGet).toHaveBeenCalledWith('api_keys.recently_used');
    expect(lastJson()).toEqual(check);
  });

  it('errors with fetch_error for an unknown check', async () => {
    setNonInteractive();
    mockGet.mockResolvedValueOnce(
      mockSdkError('Security check not found', 'not_found'),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      getSecurityCheckCommand.parseAsync(['unknown'], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('fetch_error');
  });

  it('lists the findings of a security check', async () => {
    spies = setupOutputSpies();

    await listSecurityCheckFindingsCommand.parseAsync(
      ['api_keys.recently_used'],
      { from: 'user' },
    );

    expect(mockListFindings).toHaveBeenCalledWith({
      securityCheckId: 'api_keys.recently_used',
    });
    expect(lastJson()).toEqual(findings);
  });

  it('errors with list_error for a check about members', async () => {
    setNonInteractive();
    mockListFindings.mockResolvedValueOnce(
      mockSdkError(
        "Member findings aren't available through the API.",
        'validation_error',
      ),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      listSecurityCheckFindingsCommand.parseAsync(['members.mfa_enabled'], {
        from: 'user',
      }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('list_error');
    expect(output).toContain("Member findings aren't available");
  });

  it('asks for a new run and prints the API response', async () => {
    spies = setupOutputSpies();

    await recheckSecurityChecksCommand.parseAsync([], { from: 'user' });

    expect(mockRecheck).toHaveBeenCalledTimes(1);
    expect(lastJson()).toEqual({ object: 'security_check_recheck' });
  });

  it('errors with recheck_error when rechecks are rate limited', async () => {
    setNonInteractive();
    mockRecheck.mockResolvedValueOnce({
      ...mockSdkError('Too many rechecks.', 'rate_limit_exceeded'),
      headers: { 'retry-after': '3600' },
    });
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      recheckSecurityChecksCommand.parseAsync([], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('recheck_error');
  });

  it('shows the latest version, key names and caller count of an SDK finding', () => {
    const output = renderFindingsTable([
      {
        object: 'sdk_version',
        id: 'resend-node@6.1.0',
        name: 'Node.js SDK 6.1.0',
        latest_version: '6.43.2',
        api_key_names: ['Production', 'Staging'],
        caller_count: 3,
      },
    ]);

    expect(output).toContain(
      'latest 6.43.2; keys Production, Staging; callers 3',
    );
  });
});
