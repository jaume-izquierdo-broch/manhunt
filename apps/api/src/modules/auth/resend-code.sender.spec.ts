import {
  EmailNotSentError,
  ResendCodeSender,
  type ResendEmails,
} from './resend-code.sender.js';

type SendResult = Awaited<ReturnType<ResendEmails['send']>>;

const ok: SendResult = {
  data: { id: 'email-1' },
  error: null,
  headers: null,
};

const failure = (name: string, statusCode: number | null): SendResult =>
  ({
    data: null,
    error: { name, statusCode, message: `${name} happened` },
    headers: null,
  }) as SendResult;

function setUp(...results: (SendResult | Error)[]) {
  const send = vi.fn<ResendEmails['send']>();
  for (const result of results) {
    if (result instanceof Error) send.mockRejectedValueOnce(result);
    else send.mockResolvedValueOnce(result);
  }
  const sender = new ResendCodeSender(
    { send },
    { from: 'Manhunt <no-reply@manhunt.test>', retryDelayMs: 0 },
  );
  return { send, sender };
}

describe('ResendCodeSender', () => {
  it('emails the code in the user language, as text and HTML', async () => {
    const { send, sender } = setUp(ok);

    await sender.send('ana@mail.com', '123456', 'verify', 'es');

    expect(send).toHaveBeenCalledTimes(1);
    const [payload, options] = send.mock.calls[0]!;
    expect(payload).toMatchObject({
      from: 'Manhunt <no-reply@manhunt.test>',
      to: 'ana@mail.com',
      subject: 'Tu código de verificación de Manhunt',
      text: expect.stringContaining('123456'),
      html: expect.stringContaining('123456'),
    });
    expect(options?.idempotencyKey).toMatch(/^code-verify\/[0-9a-f]{64}$/);
    expect(options?.idempotencyKey).not.toContain('ana');
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it('gives each code its own idempotency key', async () => {
    const { send, sender } = setUp(ok, ok, ok);

    await sender.send('ana@mail.com', '123456', 'verify', 'en');
    await sender.send('ana@mail.com', '654321', 'verify', 'en');
    await sender.send('ana@mail.com', '123456', 'reset', 'en');

    const keys = send.mock.calls.map(([, options]) => options?.idempotencyKey);
    expect(new Set(keys).size).toBe(3);
  });

  it.each([
    ['a 5xx', failure('internal_server_error', 500)],
    ['a rate limit', failure('rate_limit_exceeded', 429)],
    ['no answer', new Error('fetch failed')],
  ])('retries once after %s, with the same key', async (_, first) => {
    const { send, sender } = setUp(first, ok);

    await sender.send('ana@mail.com', '123456', 'reset', 'en');

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]![1]?.idempotencyKey).toBe(
      send.mock.calls[0]![1]?.idempotencyKey,
    );
  });

  it('throws when the retry fails too', async () => {
    const { send, sender } = setUp(
      failure('internal_server_error', 500),
      failure('internal_server_error', 502),
    );

    await expect(
      sender.send('ana@mail.com', '123456', 'verify', 'en'),
    ).rejects.toThrow(EmailNotSentError);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('does not retry what a retry cannot fix', async () => {
    const { send, sender } = setUp(failure('invalid_from_address', 422));

    await expect(
      sender.send('ana@mail.com', '123456', 'verify', 'en'),
    ).rejects.toThrow(/invalid_from_address/);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
