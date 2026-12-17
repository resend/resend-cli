import { Command } from '@commander-js/extra-typings';
import { runCreate } from '../../../lib/actions';
import type { GlobalOpts } from '../../../lib/client';
import { buildHelpText } from '../../../lib/help-text';
import { requireText } from '../../../lib/prompts';

export const retryAutomationRunCommand = new Command('retry')
  .description('Retry a failed or over-quota automation run')
  .option('--automation-id <id>', 'Automation ID')
  .option('--run-id <id>', 'Run ID')
  .addHelpText(
    'after',
    buildHelpText({
      context: `A run that failed starts again as a new run with a new ID.
A run that stopped because the team was over its run quota resumes under the same ID.`,
      output: '  {"object":"automation_run","id":"<run-id>"}',
      errorCodes: [
        'auth_error',
        'missing_automation_id',
        'missing_run_id',
        'retry_error',
      ],
      examples: [
        'resend automations runs retry --automation-id <id> --run-id <id>',
        'resend automations runs retry --automation-id <id> --run-id <id> --json',
      ],
    }),
  )
  .action(async (opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;

    const automationId = await requireText(
      opts.automationId,
      { message: 'Automation ID' },
      {
        message: 'Missing --automation-id flag.',
        code: 'missing_automation_id',
      },
      globalOpts,
    );

    const runId = await requireText(
      opts.runId,
      { message: 'Run ID' },
      { message: 'Missing --run-id flag.', code: 'missing_run_id' },
      globalOpts,
    );

    await runCreate(
      {
        loading: 'Retrying automation run...',
        sdkCall: (resend) =>
          resend.automations.runs.retry({ automationId, runId }),
        errorCode: 'retry_error',
        onInteractive: (r) => {
          if (r.id === runId) {
            console.log(`Run resumed: ${r.id}`);
          } else {
            console.log(`Retried as a new run: ${r.id}`);
          }
        },
      },
      globalOpts,
    );
  });
