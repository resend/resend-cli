import { Command } from '@commander-js/extra-typings';
import { runCreate } from '../../../lib/actions';
import type { GlobalOpts } from '../../../lib/client';
import { buildHelpText } from '../../../lib/help-text';
import { requireText } from '../../../lib/prompts';

export const retryAutomationRunCommand = new Command('retry')
  .description('Retry an automation run')
  .option('--automation-id <id>', 'Automation ID')
  .option('--run-id <id>', 'Run ID')
  .addHelpText(
    'after',
    buildHelpText({
      context: `A quota_exceeded run resumes and keeps its ID. A failed run is retried as a new run
with a new ID, and the failed run stays failed. A retry can send emails.

Only quota_exceeded runs, and runs that failed with an internal error in the last
30 days, can be retried. The automation must be enabled, and test runs can't be
retried. If the plan is over its automation run limit, the retry fails until the
plan has runs left.`,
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
