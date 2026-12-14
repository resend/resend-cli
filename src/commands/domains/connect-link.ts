import { Command } from '@commander-js/extra-typings';
import { runGet } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { pickId } from '../../lib/prompts';
import { domainPickerConfig } from './utils';

export const connectLinkDomainCommand = new Command('connect-link')
  .description(
    "Get one-click Domain Connect links that open the domain's DNS provider to approve the records Resend needs",
  )
  .argument('[id]', 'Domain ID')
  .addHelpText(
    'after',
    buildHelpText({
      context: `When the DNS provider supports Domain Connect, each link opens the provider, where the domain owner approves the records.
When it does not, add the records by hand: resend domains get <id>`,
      output:
        '  {"object":"connect_link","supported":true,"dns_provider":"<provider>","links":[{"purpose":"mail","url":"<url>"}]}\n  {"object":"connect_link","supported":false}\n\nLink purpose values: mail | tracking',
      errorCodes: ['auth_error', 'fetch_error'],
      examples: [
        'resend domains connect-link 4dd369bc-aa82-4ff3-97de-514ae3000ee0',
        'resend domains connect-link 4dd369bc-aa82-4ff3-97de-514ae3000ee0 --json',
      ],
    }),
  )
  .action(async (idArg, _opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
    const id = await pickId(idArg, domainPickerConfig, globalOpts);
    await runGet(
      {
        loading: 'Fetching connect link...',
        sdkCall: (resend) => resend.domains.getConnectLink(id),
        onInteractive: (c) => {
          if (!c.supported) {
            console.log(
              "One-click setup isn't supported for this domain's DNS provider.",
            );
            console.log(`Get the DNS records with: resend domains get ${id}`);
            return;
          }
          console.log(`DNS provider: ${c.dns_provider}`);
          for (const link of c.links) {
            console.log(`${link.purpose}: ${link.url}`);
          }
        },
      },
      globalOpts,
    );
  });
