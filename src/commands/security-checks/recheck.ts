import { Command } from '@commander-js/extra-typings';
import { runWrite } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { BETA_CONTEXT } from './utils';

export const recheckSecurityChecksCommand = new Command('recheck')
  .description(
    "Run the team's security checks again, in the background. Changes no settings",
  )
  .addHelpText(
    'after',
    buildHelpText({
      context: `${BETA_CONTEXT}

Results are usually ready within a minute: run security-checks list until evaluated_at changes.
A run in the last 15 seconds starts no new run. Too many rechecks return rate_limit_exceeded.`,
      output: '  {"object":"security_check_recheck"}',
      errorCodes: ['auth_error', 'recheck_error'],
      examples: [
        'resend security-checks recheck',
        'resend security-checks recheck --json',
      ],
    }),
  )
  .action(async (_opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    await runWrite(
      {
        loading: 'Requesting a security checks run...',
        sdkCall: (resend) => resend.securityChecks.recheck(),
        errorCode: 'recheck_error',
        successMsg:
          'Security checks run requested. Run `resend security-checks list` in about a minute for the results.',
      },
      globalOpts,
    );
  });
