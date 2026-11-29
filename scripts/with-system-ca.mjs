import { spawn, spawnSync } from 'node:child_process';

/**
 * Relaunches the given Node script with the operating-system trust store when
 * this Node version supports `--use-system-ca`. Corporate proxies that install
 * a root in Windows or macOS then pass certificate checks without turning
 * verification off.
 */
const scriptArgs = process.argv.slice(2);
const probe = spawnSync(process.execPath, ['--use-system-ca', '-e', ''], { stdio: 'ignore' });
const execArgv = probe.status === 0 ? ['--use-system-ca'] : [];

const child = spawn(process.execPath, [...execArgv, ...scriptArgs], {
  stdio: 'inherit',
  env: process.env,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
