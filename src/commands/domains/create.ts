import { Command, Option } from '@commander-js/extra-typings';
import { runCreate } from '../../lib/actions';
import type { GlobalOpts } from '../../lib/client';
import { buildHelpText } from '../../lib/help-text';
import { requireText } from '../../lib/prompts';
import { renderDnsRecordsTable } from './utils';

export const createDomainCommand = new Command('create')
  .description('Create a new domain and receive DNS records to configure')
  .option('--name <domain>', 'Domain name (e.g. example.com)')
  .addOption(
    new Option('--region <region>', 'Sending region').choices([
      'us-east-1',
      'eu-west-1',
      'sa-east-1',
      'ap-northeast-1',
    ] as const),
  )
  .addOption(
    new Option('--tls <mode>', 'TLS mode (default: opportunistic)').choices([
      'opportunistic',
      'enforced',
    ] as const),
  )
  .option(
    '--tracking-subdomain <subdomain>',
    'Subdomain for click and open tracking (e.g. track)',
  )
  .option(
    '--custom-return-path <subdomain>',
    'Subdomain for the Return-Path address (e.g. bounce)',
  )
  .option('--sending', 'Enable sending capability (default: enabled)')
  .option('--receiving', 'Enable receiving capability (default: disabled)')
  .addHelpText(
    'after',
    buildHelpText({
      context:
        'Non-interactive: --name is required (no prompts when stdin/stdout is not a TTY)',
      agentContext: `Next steps:
  Add the records at the domain's DNS provider. If you can edit its DNS yourself,
  for example with \`cf\`, \`wrangler\` or CLOUDFLARE_API_TOKEN (Cloudflare), \`aws\` (Route 53),
  \`vercel\`, \`gcloud\` or \`doctl\`, and the user asked you to set up the domain, add them
  yourself without asking again. Check for those CLIs and variables without printing values.
  Then run \`resend domains verify <id>\` and check \`resend domains get <id>\` until the
  status is "verified". If you can't edit the DNS, \`resend domains connect-link <id>\` gives
  the user one-click setup links when the DNS provider supports it; when it returns
  "supported": false, give the user the records from \`resend domains get <id>\`.`,
      output:
        '  Full domain object with DNS records array to configure in your DNS provider.',
      errorCodes: ['auth_error', 'missing_name', 'create_error'],
      examples: [
        'resend domains create --name example.com',
        'resend domains create --name example.com --region eu-west-1 --tls enforced',
        'resend domains create --name example.com --tracking-subdomain track',
        'resend domains create --name example.com --custom-return-path bounce',
        'resend domains create --name example.com --receiving --json',
        'resend domains create --name example.com --sending --receiving --json',
      ],
    }),
  )
  .action(async (opts, cmd) => {
    const globalOpts = cmd.optsWithGlobals() as GlobalOpts;

    const name = await requireText(
      opts.name,
      { message: 'Domain name', placeholder: 'example.com' },
      { message: 'Missing --name flag.', code: 'missing_name' },
      globalOpts,
    );

    await runCreate(
      {
        loading: 'Creating domain...',
        sdkCall: (resend) =>
          resend.domains.create({
            name,
            ...(opts.region && { region: opts.region }),
            ...(opts.tls && { tls: opts.tls }),
            ...(opts.trackingSubdomain && {
              trackingSubdomain: opts.trackingSubdomain,
            }),
            ...(opts.customReturnPath !== undefined && {
              customReturnPath: opts.customReturnPath,
            }),
            ...((opts.sending || opts.receiving) && {
              capabilities: {
                ...(opts.sending && { sending: 'enabled' as const }),
                ...(opts.receiving && { receiving: 'enabled' as const }),
              },
            }),
          }),
        onInteractive: (d) => {
          console.log(`Domain created: ${d.name} (id: ${d.id})`);
          console.log('\nDNS Records to configure:');
          console.log(renderDnsRecordsTable(d.records, d.name));
          console.log(
            `\nRun \`resend domains verify ${d.id}\` after configuring DNS.`,
          );
        },
      },
      globalOpts,
    );
  });
