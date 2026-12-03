// Compare bug runs with the baseline and print which tests detected each bug.
// A test detects a bug if it passed in the baseline and fails with the bug.
// Usage: bun scripts/compare.ts B07 [B08 ...]   (no args: every results/B* folder)
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RESULTS = join(import.meta.dir, '..', 'results');

type Outcomes = Map<string, 'passed' | 'failed' | 'flaky' | 'skipped'>;

async function e2e(id: string): Promise<Outcomes> {
  const report = await Bun.file(join(RESULTS, id, 'e2e.json')).json();
  const out: Outcomes = new Map();
  const walk = (suite: any) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const name = `${spec.file}:${spec.line} › ${spec.title}`;
        out.set(name, t.status === 'expected' ? 'passed' : t.status === 'skipped' ? 'skipped' : t.status === 'flaky' ? 'flaky' : 'failed');
      }
    }
    (suite.suites ?? []).forEach(walk);
  };
  report.suites.forEach(walk);
  return out;
}

async function api(id: string): Promise<Outcomes> {
  const report = await Bun.file(join(RESULTS, id, 'api', 'report.json')).json();
  const out: Outcomes = new Map();
  for (const file of report) {
    out.set(file.filename.split('/').pop(), file.success ? 'passed' : 'failed');
  }
  return out;
}

function detected(base: Outcomes, bug: Outcomes) {
  return [...base].filter(([name, s]) => s === 'passed' && bug.get(name) === 'failed').map(([name]) => name);
}

const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(RESULTS).filter((d) => /^B\d+$/.test(d)).sort();

const base = { e2e: await e2e('baseline'), api: await api('baseline') };
const rows: string[] = [];

for (const id of ids) {
  if (!existsSync(join(RESULTS, id))) {
    console.log(`${id}: no results, run scripts/eval-bug.sh ${id}`);
    continue;
  }
  const e = detected(base.e2e, await e2e(id));
  const a = detected(base.api, await api(id));
  console.log(`\n${id}: E2E ${e.length} test(s), API ${a.length} file(s)`);
  [...e, ...a].forEach((n) => console.log(`  - ${n}`));
  rows.push(`| ${id} | ${e.length ? 'yes' : '**no**'} (${e.length}) | ${a.length ? 'yes' : '**no**'} (${a.length}) |`);
}

const table = ['| Bug | E2E detected (tests) | API detected (files) |', '|---|---|---|', ...rows].join('\n');
writeFileSync(join(RESULTS, 'matrix.md'), table + '\n');
console.log(`\n${table}`);
