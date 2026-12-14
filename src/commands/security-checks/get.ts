import { Command } from '@commander-js/extra-typings';
import { runGet } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickId } from '../../lib/prompts';
import {
  BETA_CONTEXT,
  renderFindingsTable,
  securityCheckPickerConfig,
} from './utils';

export const getSecurityCheckCommand = new Command('get')
  .description(
    'Retrieve one security check with its status, criteria and findings',
  )
  .argument('[id]', 'Security check ID, such as api_keys.recently_used')
  .addHelpText(
    'after',
    buildHelpText({
      context: `${BETA_CONTEXT}

findings lists at most 100 items and never lists members. finding_count counts all of them.`,
      output: `  {"object":"security_check","id":"<id>","severity":"high|medium|low","status":"passed|failed|unknown","title":"<title>","description":"<text>","criteria":"<text>","dashboard_url":"<url>|null","evaluated_at":"<date>|null","status_changed_at":"<date>|null","finding_count":1,"findings":[{"object":"api_key|oauth_grant","id":"<id>","name":"<name>"}]}
  An sdk_version finding also has latest_version, api_key_names and caller_count.`,
      errorCodes: ['auth_error', 'fetch_error'],
      examples: [
        'resend security-checks get api_keys.recently_used',
        'resend security-checks get sdks.up_to_date --json',
      ],
    }),
  )
  .action(async (idArg, _opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const id = await pickId(idArg, securityCheckPickerConfig, globalOpts);
    await runGet(
      {
        loading: 'Fetching security check...',
        sdkCall: (resend) => resend.securityChecks.get(id),
        onInteractive: (check) => {
          console.log(`${check.title} — ${check.status} (${check.severity})`);
          console.log(`ID:           ${check.id}`);
          console.log(
            `Last checked: ${check.evaluated_at ?? 'not checked yet'}`,
          );
          if (check.dashboard_url) {
            console.log(`Dashboard:    ${check.dashboard_url}`);
          }
          console.log(`\n${check.description}`);
          console.log(`\nCriteria: ${check.criteria}`);
          console.log(`\nFindings (${check.finding_count}):`);
          console.log(renderFindingsTable(check));
        },
      },
      globalOpts,
    );
  });
