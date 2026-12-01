import { Command } from '@commander-js/extra-typings';
import { determineAgent } from '@vercel/detect-agent';
import { runCreate } from '../lib/actions';
import type { GlobalOpts } from '../lib/client';
import { buildHelpText } from '../lib/help-text';
import { parseJsonFlag } from '../lib/json';
import { outputError } from '../lib/output';
import { requireText } from '../lib/prompts';
import { VERSION } from '../lib/version';

type FeedbackResponse = { object: 'feedback'; id: string };

function parseMetadata(
  raw: string | undefined,
  globalOpts: GlobalOpts,
): Record<string, unknown> {
  if (raw === undefined) {
    return {};
  }
  const parsed = parseJsonFlag(raw, '--metadata', globalOpts);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return outputError(
      {
        message: '--metadata must be a JSON object.',
        code: 'invalid_metadata',
      },
      { json: globalOpts.json },
    );
  }
  return parsed as Record<string, unknown>;
}

export const feedbackCommand = new Command('feedback')
  .description('Send feedback about Resend to the Resend team')
  .option('--message <message>', 'What worked, what broke, or what is missing')
  .option(
    '--metadata <json>',
    'JSON object with extra context, such as the command that failed',
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: `Put the feedback itself in --message. Use --metadata only for short context
that helps reproduce it, like the command or error code.

The CLI version and the detected AI agent are added to the metadata automatically.

Non-interactive: --message is required.`,
      output: '  {"object":"feedback","id":"<uuid>"}',
      errorCodes: [
        'auth_error',
        'missing_message',
        'invalid_json',
        'invalid_metadata',
        'create_error',
      ],
      examples: [
        'resend feedback --message "The domains verify output does not say which record failed"',
        `resend feedback --message "emails batch rejects attachments" --metadata '{"command":"emails batch","error_code":"validation_error"}'`,
      ],
    }),
  )
  .action(async (opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;

    const message = await requireText(
      opts.message,
      { message: 'Feedback', placeholder: 'What should we improve?' },
      { message: 'Missing --message flag.', code: 'missing_message' },
      globalOpts,
    );
    const metadata = parseMetadata(opts.metadata, globalOpts);
    const { agent } = await determineAgent();

    await runCreate<FeedbackResponse>(
      {
        loading: 'Sending feedback...',
        permission: 'sending_access',
        sdkCall: (resend) =>
          resend.post<FeedbackResponse>('/feedback', {
            message,
            source: 'cli',
            metadata: {
              ...metadata,
              cli_version: VERSION,
              ...(agent && { agent: agent.name }),
            },
          }),
        onInteractive: () => {
          console.log('Thanks! Your feedback was sent to the Resend team.');
        },
      },
      globalOpts,
    );
  });
