import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const gitConfig = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
const branch = 'gh-pages';
const run = (program, args, cwd = root) => execFileSync(program, args, { cwd, stdio: 'inherit' });
const readGit = (args, cwd = root) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

if (readGit(['status', '--porcelain'])) throw new Error('Commit the source before publishing.');
run('npm', ['test']);
run('npm', ['run', 'build']);
if (process.argv.includes('--dry-run')) process.exit(0);

const remote = readGit(['remote', 'get-url', 'origin']);
const lookup = spawnSync('git', [...gitConfig, 'ls-remote', '--exit-code', '--heads', remote, branch], {
  cwd: root, stdio: 'inherit',
});
if (lookup.error) throw lookup.error;
if (lookup.status !== 0 && lookup.status !== 2) throw new Error('Could not check the Pages branch.');

const checkout = await mkdtemp(join(tmpdir(), 'b1-writing-pages-'));
try {
  if (lookup.status === 0) {
    run('git', [...gitConfig, 'clone', '--quiet', '--single-branch', '--branch', branch, remote, checkout]);
  } else {
    run('git', ['init', '-b', branch], checkout);
    run('git', ['remote', 'add', 'origin', remote], checkout);
  }
  run('git', ['config', 'user.name', readGit(['config', 'user.name'])], checkout);
  run('git', ['config', 'user.email', readGit(['config', 'user.email'])], checkout);
  const signing = spawnSync('git', ['config', '--bool', 'commit.gpgsign'], { cwd: root, encoding: 'utf8' });
  if (signing.status === 0) {
    run('git', ['config', 'commit.gpgsign', signing.stdout.trim()], checkout);
  }
  for (const entry of await readdir(checkout)) {
    if (entry !== '.git') await rm(join(checkout, entry), { recursive: true, force: true });
  }
  await cp(join(root, 'dist'), checkout, { recursive: true });
  run('git', ['add', '-A'], checkout);
  if (readGit(['status', '--porcelain'], checkout)) {
    const source = readGit(['rev-parse', '--short', 'HEAD']);
    run('git', ['commit', '-m', `Publish Schreibstudio (${source})`], checkout);
    run('git', [...gitConfig, 'push', 'origin', branch], checkout);
  } else {
    console.log('The Pages branch already matches this build.');
  }
} finally {
  await rm(checkout, { recursive: true, force: true });
}
