import type { GetDomainConnectLinkResponseSuccess } from 'resend';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { connectLinkDomainCommand } from '../../../src/commands/domains/connect-link';
import {
  captureTestEnv,
  expectExit1,
  mockExitThrow,
  mockSdkError,
  setNonInteractive,
  setupOutputSpies,
} from '../../helpers';

const DOMAIN_ID = '4dd369bc-aa82-4ff3-97de-514ae3000ee0';

const supportedResponse: GetDomainConnectLinkResponseSuccess = {
  object: 'connect_link',
  supported: true,
  dns_provider: 'Cloudflare',
  links: [
    { purpose: 'mail', url: 'https://dns.example/apply/mail' },
    { purpose: 'tracking', url: 'https://dns.example/apply/tracking' },
  ],
};

const unsupportedResponse: GetDomainConnectLinkResponseSuccess = {
  object: 'connect_link',
  supported: false,
};

const mockGetConnectLink = vi.fn(
  async (
    _id: string,
  ): Promise<
    | { data: GetDomainConnectLinkResponseSuccess; error: null }
    | ReturnType<typeof mockSdkError>
  > => ({ data: supportedResponse, error: null }),
);

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    domains = { getConnectLink: mockGetConnectLink };
  },
}));

function setInteractive(): void {
  for (const stream of [process.stdin, process.stdout]) {
    Object.defineProperty(stream, 'isTTY', { value: true, writable: true });
  }
  delete process.env.CI;
  delete process.env.GITHUB_ACTIONS;
  delete process.env.TERM;
}

describe('domains connect-link command', () => {
  const restoreEnv = captureTestEnv();
  let spies: ReturnType<typeof setupOutputSpies> | undefined;
  let errorSpy: MockInstance | undefined;
  let stderrSpy: MockInstance | undefined;
  let exitSpy: MockInstance | undefined;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockGetConnectLink.mockClear();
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

  it('outputs the connect link JSON for the given domain in non-interactive mode', async () => {
    spies = setupOutputSpies();

    await connectLinkDomainCommand.parseAsync([DOMAIN_ID], { from: 'user' });

    expect(mockGetConnectLink.mock.calls[0]).toStrictEqual([DOMAIN_ID]);
    const output = spies.logSpy.mock.calls[0][0] as string;
    expect(JSON.parse(output)).toStrictEqual(supportedResponse);
  });

  it('prints the DNS provider and each link in interactive mode', async () => {
    setInteractive();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await connectLinkDomainCommand.parseAsync([DOMAIN_ID], { from: 'user' });

    const output = logSpy.mock.calls.map((c) => c[0]);
    logSpy.mockRestore();
    expect(output).toContain('DNS provider: Cloudflare');
    expect(output).toContain('mail: https://dns.example/apply/mail');
    expect(output).toContain('tracking: https://dns.example/apply/tracking');
  });

  it('points to domains get when one-click setup is not supported', async () => {
    mockGetConnectLink.mockResolvedValueOnce({
      data: unsupportedResponse,
      error: null,
    });
    setInteractive();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    await connectLinkDomainCommand.parseAsync([DOMAIN_ID], { from: 'user' });

    const output = logSpy.mock.calls.map((c) => c[0]).join('\n');
    logSpy.mockRestore();
    expect(output).toContain("isn't supported");
    expect(output).toContain(`resend domains get ${DOMAIN_ID}`);
  });

  it('errors with missing_id when no argument in non-interactive mode', async () => {
    setNonInteractive();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      connectLinkDomainCommand.parseAsync([], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('missing_id');
    expect(mockGetConnectLink).not.toHaveBeenCalled();
  });

  it('errors with fetch_error when SDK returns an error', async () => {
    setNonInteractive();
    mockGetConnectLink.mockResolvedValueOnce(
      mockSdkError('Domain not found', 'not_found'),
    );
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    exitSpy = mockExitThrow();

    await expectExit1(() =>
      connectLinkDomainCommand.parseAsync([DOMAIN_ID], { from: 'user' }),
    );

    const output = errorSpy.mock.calls.map((c) => c[0]).join(' ');
    expect(output).toContain('fetch_error');
  });
});
