import { Command } from '@commander-js/extra-typings';
import { runList } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { BETA_CONTEXT, renderSecurityChecksTable } from './utils';

export const listSecurityChecksCommand = new Command('list')
  .alias('ls')
  .description("List the team's security checks with the status of each one")
  .addHelpText(
    'after',
    buildHelpText({
      context: BETA_CONTEXT,
      output: `  {"object":"list","has_more":false,"data":[{"object":"security_check","id":"<id>","severity":"high|medium|low","status":"passed|failed|unknown","title":"<title>","description":"<text>","criteria":"<text>","dashboard_url":"<url>|null","evaluated_at":"<date>|null","status_changed_at":"<date>|null","finding_count":0,"findings":[]}]}`,
      errorCodes: ['auth_error', 'list_error'],
      examples: [
        'resend security-checks list',
        'resend security-checks list --json',
      ],
    }),
  )
  .action(async (_opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    await runList(
      {
        loading: 'Fetching security checks...',
        sdkCall: (resend) => resend.securityChecks.list(),
        onInteractive: (list) => {
          console.log(renderSecurityChecksTable(list.data));
        },
      },
      globalOpts,
    );
  });
