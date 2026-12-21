// Regenerates samples/input and samples/output from the committed demo data.
// Usage: npm run samples
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [join(root, 'scripts/generate-demo-data.mjs')], { stdio: 'inherit' });

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { parseCsv } = await server.ssrLoadModule('/src/shell/csvParser.ts');
  const { autoMapColumns } = await server.ssrLoadModule('/src/shell/columns.ts');
  const cols = await server.ssrLoadModule('/src/data/columns.ts');
  const { checkPam } = await server.ssrLoadModule('/src/rules/pam.ts');
  const { findingsCsv, pamSummary } = await server.ssrLoadModule('/src/rules/exports.ts');

  const load = (name, defs) => {
    const p = parseCsv(readFileSync(join(root, 'samples/input', name), 'utf8'));
    return { rows: p.rows, mapping: autoMapColumns(p.headers, defs) };
  };
  const result = checkPam({
    accounts: load('privileged-accounts.csv', cols.ACCOUNT_COLUMNS),
    targets: load('vault-targets.csv', cols.TARGET_COLUMNS),
    hr: load('hr-snapshot.csv', cols.HR_COLUMNS),
    // Fixed reference date so the committed sample outputs stay reproducible.
    asOf: '2026-12-21',
  });
  const out = join(root, 'samples/output');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'pam-hygiene-findings.csv'), findingsCsv(result));
  writeFileSync(
    join(out, 'pam-hygiene-summary.md'),
    pamSummary(result, {
      datasetLabel: 'Taff Valley Services privileged access estate (fictional)',
      sources: { accounts: 'privileged-accounts.csv', targets: 'vault-targets.csv', hr: 'hr-snapshot.csv' },
    }),
  );
  console.log('Findings by check:', result.kpis.byRule, 'KPIs:', result.kpis);
} finally {
  await server.close();
}
