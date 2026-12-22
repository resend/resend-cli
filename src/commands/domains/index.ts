import { Command } from '@commander-js/extra-typings';
import { buildHelpText } from '../../lib/help-text';
import { claimCommand } from './claim';
import { connectLinkDomainCommand } from './connect-link';
import { createDomainCommand } from './create';
import { deleteDomainCommand } from './delete';
import { forgeCommand } from './forge';
import { getDomainCommand } from './get';
import { listDomainsCommand } from './list';
import { updateDomainCommand } from './update';
import { verifyDomainCommand } from './verify';

export const domainsCommand = new Command('domains')
  .description('Manage verified sending and receiving domains')
  .addHelpText(
    'after',
    buildHelpText({
      context: `Domain lifecycle:
  1. resend domains create --name example.com    (get DNS records)
  2. Configure DNS records at your DNS provider
     (or resend domains connect-link <id> for one-click setup, if supported)
  3. resend domains verify <id>                  (trigger verification)
  4. resend domains get <id>                     (poll until "verified")`,
      examples: [
        'resend domains list',
        'resend domains create --name example.com --region us-east-1',
        'resend domains connect-link 4dd369bc-aa82-4ff3-97de-514ae3000ee0',
        'resend domains verify 4dd369bc-aa82-4ff3-97de-514ae3000ee0',
        'resend domains get 4dd369bc-aa82-4ff3-97de-514ae3000ee0',
        'resend domains update <id> --tls enforced --open-tracking',
        'resend domains delete <id> --yes',
        'resend domains claim create --name example.com',
        'resend domains forge enable <id>',
      ],
    }),
  )
  .addCommand(createDomainCommand)
  .addCommand(connectLinkDomainCommand)
  .addCommand(verifyDomainCommand)
  .addCommand(getDomainCommand)
  .addCommand(listDomainsCommand, { isDefault: true })
  .addCommand(updateDomainCommand)
  .addCommand(deleteDomainCommand)
  .addCommand(claimCommand)
  .addCommand(forgeCommand);
