import { Command } from '@commander-js/extra-typings';
import { runList } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickId } from '../../lib/prompts';
import {
  BETA_CONTEXT,
  renderFindingsTable,
  securityCheckPickerConfig,
} from './utils';

export const listSecurityCheckFindingsCommand = new Command('findings')
  .description(
    'List the API keys, apps or client versions that a security check flags',
  )
  .argument('[id]', 'Security check ID, such as api_keys.recently_used')
  .addHelpText(
    'after',
    buildHelpText({
      context: `${BETA_CONTEXT}

Lists at most 250 findings. finding_count on the check is the full number.
Checks about members fail with list_error: see those findings in the dashboard.`,
      output: `  {"object":"list","has_more":false,"data":[{"object":"api_key|oauth_grant|sdk_version","id":"<id>","name":"<name>"}]}
  An sdk_version finding also has latest_version, api_key_names and caller_count.`,
      errorCodes: ['auth_error', 'list_error'],
      examples: [
        'resend security-checks findings api_keys.recently_used',
        'resend security-checks findings sdks.up_to_date --json',
      ],
    }),
  )
  .action(async (idArg, _opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const id = await pickId(idArg, securityCheckPickerConfig, globalOpts);
    await runList(
      {
        loading: 'Fetching findings...',
        sdkCall: (resend) =>
          resend.securityChecks.findings.list({ securityCheckId: id }),
        onInteractive: (list) => {
          console.log(renderFindingsTable(list.data));
        },
      },
      globalOpts,
    );
  });
