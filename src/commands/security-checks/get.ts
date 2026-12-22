import { Command } from '@commander-js/extra-typings';
import { runGet } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickId } from '../../lib/prompts';
import { BETA_CONTEXT, securityCheckPickerConfig } from './utils';

export const getSecurityCheckCommand = new Command('get')
  .description(
    'Retrieve one security check with its status, criteria and finding count',
  )
  .argument('[id]', 'Security check ID, such as api_keys.recently_used')
  .addHelpText(
    'after',
    buildHelpText({
      context: `${BETA_CONTEXT}

To see what the check flags, run security-checks findings <id>.`,
      output: `  {"object":"security_check","id":"<id>","severity":"high|medium|low","status":"passed|failed|unknown","name":"<name>","description":"<text>","criteria":"<text>","dashboard_url":"<url>|null","updated_at":"<date>|null","status_changed_at":"<date>|null","finding_count":1}`,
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
          console.log(`${check.name} — ${check.status} (${check.severity})`);
          console.log(`ID:           ${check.id}`);
          console.log(`Last checked: ${check.updated_at ?? 'not checked yet'}`);
          if (check.dashboard_url) {
            console.log(`Dashboard:    ${check.dashboard_url}`);
          }
          console.log(`\n${check.description}`);
          console.log(`\nCriteria: ${check.criteria}`);
          console.log(`\nFindings: ${check.finding_count}`);
          if (check.finding_count > 0 && !check.id.startsWith('members.')) {
            console.log(
              `Run \`resend security-checks findings ${check.id}\` to see them.`,
            );
          }
        },
      },
      globalOpts,
    );
  });
