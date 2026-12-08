import { Command } from '@commander-js/extra-typings';
import { runDelete } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickItem } from '../../lib/prompts';
import { templatePickerConfig } from './utils';

export const deleteTemplateCommand = new Command('delete')
  .alias('rm')
  .description('Delete a template')
  .argument('[id]', 'Template ID or alias')
  .option(
    '--yes',
    'Skip the confirmation prompt (required in non-interactive mode)',
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: `Warning: Deleting a template is permanent and cannot be undone.

Delete fails with a 409 while a published automation (enabled or draining) still sends the template. The error lists those automations. Remove the template from an enabled automation's send steps or stop it, wait for a draining one's runs to finish, then try again.

Non-interactive: --yes is required to confirm deletion when stdin/stdout is not a TTY.`,
      output: `  {"object":"template","id":"<uuid>","deleted":true}`,
      errorCodes: ['auth_error', 'confirmation_required', 'delete_error'],
      examples: [
        'resend templates delete 78261eea-8f8b-4381-83c6-79fa7120f1cf',
        'resend templates delete 78261eea-8f8b-4381-83c6-79fa7120f1cf --yes',
        'resend templates rm my-template-alias --yes',
        'resend templates delete 78261eea-8f8b-4381-83c6-79fa7120f1cf --yes --json',
      ],
    }),
  )
  .action(async (idArg, opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const picked = await pickItem(idArg, templatePickerConfig, globalOpts);
    await runDelete(
      picked.id,
      !!opts.yes,
      {
        confirmMessage: `Delete template "${picked.label}"?\nID: ${picked.id}\nThis action is permanent and cannot be undone.`,
        loading: 'Deleting template...',
        object: 'template',
        successMsg: 'Template deleted',
        sdkCall: (resend) => resend.templates.remove(picked.id),
      },
      globalOpts,
    );
  });
