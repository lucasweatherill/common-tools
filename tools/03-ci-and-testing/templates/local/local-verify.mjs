#!/usr/bin/env node
// Runs tiers from ci-profile.json and writes a receipt tied to the commit SHA.
// Usage: node local-verify.mjs run [T0 T1 ...]   |   node local-verify.mjs check <sha>
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const sh = (c, a) => spawnSync(c, a, { encoding: 'utf8' });
const git = (...a) => { const r = sh('git', a); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
const receiptPath = 'tmp/local-verify/receipt.json';
const profile = JSON.parse(readFileSync('ci-profile.json', 'utf8')); // missing/invalid => throws => fail closed
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'check') {
  const sha = rest[0];
  const ok = existsSync(receiptPath) && (() => { const r = JSON.parse(readFileSync(receiptPath, 'utf8')); return r.sha === sha && r.passed === true; })();
  process.exit(ok ? 0 : 1);
}
if (mode !== 'run') { console.error('Use: run [tiers] | check <sha>'); process.exit(2); }

const dirty = git('status', '--porcelain') !== '';
const tiers = rest.length ? rest : profile.prePush;
const results = [];
let passed = true;
for (const t of tiers) for (const cmd of profile.tiers[t] ?? (() => { throw new Error(`Unknown tier ${t}`); })()) {
  console.log(`[${t}] ${cmd}`);
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit' });
  results.push({ tier: t, cmd, exit: r.status });
  if (r.status !== 0) { passed = false; break; }
}
if (dirty) { console.error('Working tree is dirty: result not recorded as a pass.'); passed = false; }
mkdirSync('tmp/local-verify', { recursive: true });
writeFileSync(receiptPath, JSON.stringify({ sha: git('rev-parse', 'HEAD'), tiers, passed, results, at: new Date().toISOString() }, null, 2));
process.exit(passed ? 0 : 1);
