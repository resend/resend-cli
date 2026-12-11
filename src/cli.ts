#!/usr/bin/env node
import { Command } from '@commander-js/extra-typings';
import { determineAgent } from '@vercel/detect-agent';
import pc from 'picocolors';
import { apiKeysCommand } from './commands/api-keys/index';
import { authCommand } from './commands/auth/index';
import { loginCommand } from './commands/auth/login';
import { logoutCommand } from './commands/auth/logout';
import { automationsCommand } from './commands/automations/index';
import { broadcastsCommand } from './commands/broadcasts/index';
import { careersCommand } from './commands/careers/index';
import { listCommandsCommand } from './commands/commands';
import { completionCommand } from './commands/completion';
import { contactPropertiesCommand } from './commands/contact-properties/index';
import { contactsCommand } from './commands/contacts/index';
import { docsCommand } from './commands/docs';
import { doctorCommand } from './commands/doctor';
import { domainsCommand } from './commands/domains/index';
import { emailsCommand } from './commands/emails/index';
import { eventsCommand } from './commands/events/index';
import { feedbackCommand } from './commands/feedback';
import { inboxesCommand } from './commands/inboxes/index';
import { logsCommand } from './commands/logs/index';
import { oauthGrantsCommand } from './commands/oauth-grants/index';
import { openCommand } from './commands/open';
import { securityChecksCommand } from './commands/security-checks/index';
import { segmentsCommand } from './commands/segments/index';
import { suppressionsCommand } from './commands/suppressions/index';
import { templatesCommand } from './commands/templates/index';
import { topicsCommand } from './commands/topics/index';
import { updateCommand } from './commands/update';
import { usageCommand } from './commands/usage';
import { webhooksCommand } from './commands/webhooks/index';
import { whoamiCommand } from './commands/whoami';
import { setupCliExitHandler } from './lib/cli-exit';
import { installCommandSuggestions } from './lib/command-suggestions';
import { printBannerPlain } from './lib/logo';
import { errorMessage, getReportedError, outputError } from './lib/output';
import { type CommandContext, trackCommandExit } from './lib/telemetry';
import { checkForUpdates } from './lib/update-check';
import { PACKAGE_NAME, VERSION } from './lib/version';

setupCliExitHandler();
let commandContext: CommandContext | undefined;
process.on('exit', (code) =>
  trackCommandExit(code, commandContext, getReportedError()),
);

const program = new Command()
  .name('resend')
  .description('Resend CLI — email for developers')
  .configureHelp({
    showGlobalOptions: true,
    styleTitle: (str) => pc.gray(str),
  })
  .configureOutput({
    writeErr: (str) => {
      process.stderr.write(str.replace(/^error:/, () => pc.red('error:')));
    },
  })
  .helpCommand(true)
  .version(
    `${PACKAGE_NAME} v${VERSION}`,
    '-v, --version',
    'Output the current version',
  )
  .option('--api-key <key>', 'Resend API key (overrides env/config)')
  .option('-p, --profile <name>', 'Profile to use (overrides RESEND_PROFILE)')
  .option('--json', 'Force JSON output')
  .option('-q, --quiet', 'Suppress spinners and status output (implies --json)')
  .option(
    '--insecure-storage',
    'Save API key as plaintext instead of secure storage',
  )
  .hook('preAction', async (thisCommand, actionCommand) => {
    const parts: string[] = [];
    for (
      let cmd = actionCommand;
      cmd?.parent;
      cmd = cmd.parent as typeof actionCommand
    ) {
      parts.unshift(cmd.name());
    }
    const extractFlags = (cmd: typeof actionCommand) =>
      cmd.options
        .filter(
          (opt) => cmd.getOptionValueSource(opt.attributeName()) === 'cli',
        )
        .map(
          (opt) =>
            opt.long?.replace(/^--/, '') ?? opt.short?.replace(/^-/, '') ?? '',
        )
        .filter(Boolean);

    if (actionCommand.optsWithGlobals().quiet) {
      thisCommand.setOptionValue('json', true);
    }

    if (parts.length > 0 && parts[0] !== 'update' && parts[0] !== 'telemetry') {
      commandContext = {
        command: parts.join(' '),
        json: Boolean(thisCommand.opts().json),
        flags: extractFlags(actionCommand),
        globalFlags: extractFlags(thisCommand),
        agent: (await determineAgent()).agent?.name,
      };
    }
    if (actionCommand.optsWithGlobals().insecureStorage) {
      process.env.RESEND_CREDENTIAL_STORE = 'file';
    }
  })
  .addHelpText(
    'after',
    `
${pc.gray('Examples:')}

- Login to Resend

  ${pc.blue('$ resend login')}

- Send an email

  ${pc.blue('$ resend emails send')}
`,
  )
  .action(() => {
    if (process.stdout.isTTY) {
      printBannerPlain();
    }
    const opts = program.opts();
    if (opts.apiKey) {
      outputError(
        {
          message:
            '--api-key is a per-command override and was not saved. To store your API key, run `resend login`.',
          code: 'missing_command',
        },
        { json: opts.json },
      );
    }
    program.help();
  })
  .addCommand(loginCommand)
  .addCommand(emailsCommand)
  .addCommand(broadcastsCommand)
  .addCommand(automationsCommand)
  .addCommand(eventsCommand)
  .addCommand(templatesCommand)
  .addCommand(contactsCommand)
  .addCommand(contactPropertiesCommand)
  .addCommand(segmentsCommand)
  .addCommand(topicsCommand)
  .addCommand(domainsCommand)
  .addCommand(logsCommand)
  .addCommand(usageCommand)
  .addCommand(careersCommand)
  .addCommand(suppressionsCommand)
  .addCommand(inboxesCommand)
  .addCommand(apiKeysCommand)
  .addCommand(webhooksCommand)
  .addCommand(oauthGrantsCommand)
  .addCommand(securityChecksCommand)
  .addCommand(authCommand)
  .addCommand(logoutCommand)
  .addCommand(whoamiCommand)
  .addCommand(doctorCommand)
  .addCommand(feedbackCommand)
  .addCommand(openCommand)
  .addCommand(docsCommand)
  .addCommand(updateCommand)
  .addCommand(listCommandsCommand)
  .addCommand(completionCommand);

const telemetryCommand = new Command('telemetry')
  .description('Telemetry management')
  .helpCommand(false);

telemetryCommand
  .command('flush')
  .argument('<file>')
  .action(async (file) => {
    const { flushFromFile } = await import('./lib/telemetry');
    await flushFromFile(file);
  });

program.addCommand(telemetryCommand, { hidden: true });
installCommandSuggestions(program);

program
  .parseAsync()
  .then(() => {
    // Skip the background update notice when the user explicitly ran `update`
    const ran = program.args[0];
    if (ran === 'update' || ran === 'telemetry') {
      return;
    }

    const globals = program.opts();
    void checkForUpdates({
      json: Boolean(globals.json || globals.quiet),
    }).catch(() => {});
  })
  .catch((err) => {
    outputError({
      message: errorMessage(err, 'An unexpected error occurred'),
      code: 'unexpected_error',
    });
  });
