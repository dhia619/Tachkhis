import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['--no-warnings', 'server/index.mjs'], {
  stdio: 'inherit',
});
const vite = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite'], {
  stdio: 'inherit',
});

function cleanup() {
  server.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
