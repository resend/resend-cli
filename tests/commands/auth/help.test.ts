import { expect, it } from 'vitest';
import { authCommand } from '../../../src/commands/auth';
import { loginCommand } from '../../../src/commands/auth/login';

for (const command of [authCommand, loginCommand]) {
  it(`${command.name()} help keeps keys out of shell history`, () => {
    const { writeOut } = command.configureOutput();
    let help = '';
    try {
      command.configureOutput({
        writeOut: (text) => {
          help += text;
        },
      });
      command.outputHelp();
    } finally {
      command.configureOutput({ writeOut });
    }

    expect(/\bre_[\w.-]+/.test(help)).toBe(false);
    expect(help).toContain('resend login --web');
    expect(help).toContain('RESEND_API_KEY');
  });
}
