import { Command } from '@commander-js/extra-typings';
import { buildHelpText } from '../../../lib/help-text';
import { cancelAutomationRunCommand } from './cancel';
import { getAutomationRunCommand } from './get';
import { listAutomationRunsCommand } from './list';
import { retryAutomationRunCommand } from './retry';

export const automationRunsCommand = new Command('runs')
  .description('Manage automation runs')
  .addHelpText(
    'after',
    buildHelpText({
      context: `Runs represent individual executions of an automation.
Each run is triggered by an event and progresses through the automation's steps.

Run status values: running | completed | failed | cancelled | quota_exceeded | skipped`,
      examples: [
        'resend automations runs <automation-id>',
        'resend automations runs list <automation-id> --limit 25',
        'resend automations runs get --automation-id <id> --run-id <id>',
        'resend automations runs cancel --automation-id <id> --run-id <id>',
        'resend automations runs retry --automation-id <id> --run-id <id>',
      ],
    }),
  )
  .addCommand(listAutomationRunsCommand, { isDefault: true })
  .addCommand(getAutomationRunCommand)
  .addCommand(cancelAutomationRunCommand)
  .addCommand(retryAutomationRunCommand);
