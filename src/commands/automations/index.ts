import { Command } from '@commander-js/extra-typings';
import { buildHelpText } from '../../lib/help-text';
import { createAutomationCommand } from './create';
import { deleteAutomationCommand } from './delete';
import { duplicateAutomationCommand } from './duplicate';
import { getAutomationCommand } from './get';
import { listAutomationsCommand } from './list';
import { openAutomationCommand } from './open';
import { automationRunsCommand } from './runs/index';
import { stopAutomationCommand } from './stop';
import { updateAutomationCommand } from './update';

export const automationsCommand = new Command('automations')
  .description('Manage automations')
  .addHelpText(
    'after',
    buildHelpText({
      context: `Automations are event-driven workflows composed of steps and connections.

Steps define the actions (trigger, delay, send_email, wait_for_event, condition).
Connections define the flow between steps (default, condition_met, condition_not_met, timeout, event_received).

Lifecycle:
  1. resend automations create --name "Welcome" --file workflow.json
  2. resend automations update <id> --status enabled
  3. resend automations duplicate <id>                   (copy an automation)
  4. resend automations stop <id> [--drain]              (stop automation)
  5. resend automations runs <id>                        (inspect runs)
  6. resend automations open <id>                        (view in dashboard)`,
      examples: [
        'resend automations list',
        'resend automations create --name "Welcome Flow" --file workflow.json',
        'resend automations get <id>',
        'resend automations update <id> --status enabled',
        'resend automations duplicate <id>',
        'resend automations stop <id>',
        'resend automations stop <id> --drain',
        'resend automations delete <id> --yes',
        'resend automations runs <automation-id>',
        'resend automations runs get --automation-id <id> --run-id <id>',
        'resend automations runs cancel --automation-id <id> --run-id <id>',
        'resend automations runs retry --automation-id <id> --run-id <id>',
        'resend automations open <id>',
      ],
    }),
  )
  .addCommand(createAutomationCommand)
  .addCommand(getAutomationCommand)
  .addCommand(listAutomationsCommand, { isDefault: true })
  .addCommand(updateAutomationCommand)
  .addCommand(deleteAutomationCommand)
  .addCommand(duplicateAutomationCommand)
  .addCommand(stopAutomationCommand)
  .addCommand(openAutomationCommand)
  .addCommand(automationRunsCommand);
