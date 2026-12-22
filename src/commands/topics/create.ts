import { Command, Option } from '@commander-js/extra-typings';
import { runCreate } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { requireText } from '../../lib/prompts';

export const createTopicCommand = new Command('create')
  .description('Create a new topic for subscription management')
  .option('--name <name>', 'Topic name (required)')
  .option(
    '--description <description>',
    'Description shown to contacts when managing subscriptions',
  )
  .addOption(
    new Option(
      '--default-subscription <mode>',
      'Default subscription state for contacts',
    )
      .choices(['opt_in', 'opt_out'] as const)
      .default('opt_in' as const),
  )
  .addOption(
    new Option(
      '--visibility <mode>',
      'Who can see the topic on the unsubscribe page (API default: private)',
    ).choices(['public', 'private'] as const),
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: `Topics enable fine-grained subscription management. Contacts can opt in or out of
individual topics. Broadcasts can target only contacts opted into a specific topic.

Example topics: "Product Updates", "Security Alerts", "Weekly Digest".

--default-subscription controls what happens for contacts with no explicit subscription:
  opt_in   Contacts receive broadcasts unless they explicitly opt out (default)
  opt_out  Contacts do NOT receive broadcasts unless they explicitly opt in

--visibility controls who can see the topic on the unsubscribe page:
  public   All contacts can see the topic
  private  Only contacts who are opted in to the topic can see it (default)

Non-interactive: --name is required.`,
      output: `  {"id":"<uuid>"}`,
      errorCodes: ['auth_error', 'missing_name', 'create_error'],
      examples: [
        'resend topics create --name "Product Updates"',
        'resend topics create --name "Weekly Digest" --default-subscription opt_out',
        'resend topics create --name "Changelog" --visibility public',
        'resend topics create --name "Security Alerts" --description "Critical security notices" --json',
      ],
    }),
  )
  .action(async (opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;

    const name = await requireText(
      opts.name,
      { message: 'Topic name', placeholder: 'e.g. Product Updates' },
      { message: 'Missing --name flag.', code: 'missing_name' },
      globalOpts,
    );

    await runCreate(
      {
        loading: 'Creating topic...',
        sdkCall: (resend) =>
          resend.topics.create({
            name,
            defaultSubscription: opts.defaultSubscription,
            ...(opts.description && { description: opts.description }),
            ...(opts.visibility && { visibility: opts.visibility }),
          }),
        onInteractive: (data) => {
          console.log(`Topic created: ${data.id}`);
        },
      },
      globalOpts,
    );
  });
