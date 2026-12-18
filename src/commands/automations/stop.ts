import { Command } from '@commander-js/extra-typings';
import { runCreate } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickId } from '../../lib/prompts';
import { automationPickerConfig } from './utils';

type StopAutomationResult = {
  object: 'automation';
  id: string;
  status: 'disabled' | 'draining';
};

export const stopAutomationCommand = new Command('stop')
  .description('Stop an automation')
  .argument('[id]', 'Automation ID')
  .option('--drain', 'Let runs in progress finish instead of cancelling them')
  .addHelpText(
    'after',
    buildHelpText({
      context: `Without --drain, the automation's runs in progress are cancelled and its status
becomes disabled.

With --drain, runs in progress keep going and no new runs start. The status is
draining until the last run finishes, then disabled. If no run is in progress, the
status is disabled right away. Draining only changes an enabled automation.

Runs that are quota_exceeded are cancelled either way.`,
      output:
        '  {"object":"automation","id":"<id>","status":"disabled|draining"}',
      errorCodes: ['auth_error', 'stop_error'],
      examples: [
        'resend automations stop <id>',
        'resend automations stop <id> --drain',
        'resend automations stop <id> --json',
      ],
    }),
  )
  .action(async (idArg, opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const id = await pickId(idArg, automationPickerConfig, globalOpts);
    await runCreate<StopAutomationResult>(
      {
        loading: 'Stopping automation...',
        sdkCall: (resend) =>
          opts.drain
            ? resend.post<StopAutomationResult>(`/automations/${id}/stop`, {
                drain: true,
              })
            : resend.automations.stop(id),
        errorCode: 'stop_error',
        onInteractive: (data) => {
          if (!opts.drain) {
            console.log('Automation stopped');
          } else if (data.status === 'draining') {
            console.log(
              'Automation draining. It becomes disabled when its last run finishes.',
            );
          } else {
            console.log('Automation stopped. Status: disabled');
          }
        },
      },
      globalOpts,
    );
  });
