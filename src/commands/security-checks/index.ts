import { Command } from '@commander-js/extra-typings';
import { buildHelpText } from '../../lib/help-text';
import { listSecurityCheckFindingsCommand } from './findings';
import { getSecurityCheckCommand } from './get';
import { listSecurityChecksCommand } from './list';
import { recheckSecurityChecksCommand } from './recheck';
import { BETA_CONTEXT } from './utils';

export const securityChecksCommand = new Command('security-checks')
  .description(
    "Check the team's security setup: MFA, members, API keys, authorized apps and SDK versions (beta)",
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: BETA_CONTEXT,
      examples: [
        'resend security-checks list',
        'resend security-checks get api_keys.recently_used',
        'resend security-checks findings api_keys.recently_used',
        'resend security-checks recheck',
      ],
    }),
  )
  .addCommand(listSecurityChecksCommand, { isDefault: true })
  .addCommand(getSecurityCheckCommand)
  .addCommand(listSecurityCheckFindingsCommand)
  .addCommand(recheckSecurityChecksCommand);
