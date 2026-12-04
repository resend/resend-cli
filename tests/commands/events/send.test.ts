import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEventCommand } from '../../../src/commands/events/send';
import { captureTestEnv, setupOutputSpies } from '../../helpers';

const mockSend = vi.fn(async () => ({
  data: { object: 'event' as const, event: 'user.signed_up' },
  error: null,
}));

vi.mock('resend', () => ({
  Resend: class MockResend {
    constructor(public key: string) {}
    events = { send: mockSend };
  },
}));

describe('events send command', () => {
  const restoreEnv = captureTestEnv();

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    mockSend.mockClear();
  });

  afterEach(() => {
    restoreEnv();
  });

  it('passes idempotencyKey as second arg to events.send', async () => {
    setupOutputSpies();

    await sendEventCommand.parseAsync(
      [
        '--event',
        'user.signed_up',
        '--email',
        'user@example.com',
        '--idempotency-key',
        'my-key-123',
      ],
      { from: 'user' },
    );

    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0]).toStrictEqual([
      { event: 'user.signed_up', email: 'user@example.com' },
      { idempotencyKey: 'my-key-123' },
    ]);
  });
});
