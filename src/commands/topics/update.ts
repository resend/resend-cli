import { Command, Option } from '@commander-js/extra-typings';
import { runWrite } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { outputError } from '../../lib/output';
import { pickId } from '../../lib/prompts';
import { topicPickerConfig } from './utils';

export const updateTopicCommand = new Command('update')
  .description("Update a topic's name, description, or visibility")
  .argument('[id]', 'Topic UUID')
  .option('--name <name>', 'New topic name')
  .option('--description <description>', 'New description shown to contacts')
  .addOption(
    new Option(
      '--visibility <mode>',
      'Who can see the topic on the unsubscribe page',
    ).choices(['public', 'private'] as const),
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: `At least one of --name, --description, or --visibility must be provided to update the topic.
Pass --description "" to clear the description shown to contacts.

--visibility controls who can see the topic on the unsubscribe page:
  public   All contacts can see the topic
  private  Only contacts who are opted in to the topic can see it

Note: --default-subscription cannot be changed after creation.
To change the default subscription, delete the topic and recreate it.`,
      output: `  {"id":"<uuid>"}`,
      errorCodes: ['auth_error', 'no_changes', 'update_error'],
      examples: [
        'resend topics update 78261eea-8f8b-4381-83c6-79fa7120f1cf --name "Security Alerts"',
        'resend topics update 78261eea-8f8b-4381-83c6-79fa7120f1cf --description "Critical notices" --json',
        'resend topics update 78261eea-8f8b-4381-83c6-79fa7120f1cf --visibility public',
      ],
    }),
  )
  .action(async (idArg, opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const id = await pickId(idArg, topicPickerConfig, globalOpts);

    // --description "" clears the text shown to contacts, so a defined
    // description is a change even when it is empty.
    if (!opts.name && opts.description === undefined && !opts.visibility) {
      outputError(
        {
          message:
            'Provide at least one option to update: --name, --description, or --visibility.',
          code: 'no_changes',
        },
        { json: globalOpts.json },
      );
    }

    await runWrite(
      {
        loading: 'Updating topic...',
        sdkCall: (resend) =>
          resend.topics.update({
            id,
            ...(opts.name && { name: opts.name }),
            ...(opts.description !== undefined && {
              description: opts.description,
            }),
            ...(opts.visibility && { visibility: opts.visibility }),
          }),
        errorCode: 'update_error',
        successMsg: `Topic updated: ${id}`,
      },
      globalOpts,
    );
  });
