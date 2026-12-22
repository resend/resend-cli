import { Command } from '@commander-js/extra-typings';
import { runWrite } from '../../../lib/actions';
import type { GlobalOpts } from '../../../lib/client';
import { buildHelpText } from '../../../lib/help-text';
import { requireText } from '../../../lib/prompts';

export const cancelAutomationRunCommand = new Command('cancel')
  .description('Cancel an automation run')
  .option('--automation-id <id>', 'Automation ID')
  .option('--run-id <id>', 'Run ID')
  .addHelpText(
    'after',
    buildHelpText({
      context: `Cancelling a run skips its remaining steps. Emails the run already sent stay sent,
and the automation stays enabled. To disable the automation and cancel all of its
runs in progress, use "resend automations stop" instead.

You can cancel a run that's running or quota_exceeded. Cancelling a run that's
completed, failed, or skipped fails with cancel_error. Cancelling a run that's
already cancelled succeeds and changes nothing.`,
      output:
        '  {"object":"automation_run","id":"<run-id>","status":"cancelled"}',
      errorCodes: [
        'auth_error',
        'missing_automation_id',
        'missing_run_id',
        'cancel_error',
      ],
      examples: [
        'resend automations runs cancel --automation-id <id> --run-id <id>',
        'resend automations runs cancel --automation-id <id> --run-id <id> --json',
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

    await runWrite(
      {
        loading: 'Cancelling automation run...',
        sdkCall: (resend) =>
          resend.automations.runs.cancel({ automationId, runId }),
        errorCode: 'cancel_error',
        successMsg: 'Automation run cancelled',
      },
      globalOpts,
    );
  });
