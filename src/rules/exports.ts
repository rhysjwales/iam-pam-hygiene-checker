/** CSV and Markdown export builders for the PAM Hygiene Checker. */
import { toCsv } from '../shell/csvParser';
import { PAM_RULES, type PamResult } from './pam';

export const FINDINGS_HEADERS = [
  'FindingId',
  'RuleId',
  'Check',
  'Severity',
  'AccountName',
  'TargetName',
  'Owner',
  'Detail',
  'RecommendedAction',
];

export function findingsCsv(result: PamResult): string {
  return toCsv(
    FINDINGS_HEADERS,
    result.findings.map((f) => [f.id, f.ruleId, f.check, f.severity, f.account, f.target, f.owner, f.detail, f.action]),
  );
}

function mdCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export interface SummaryOptions {
  datasetLabel: string;
  sources: { accounts: string; targets: string | null; hr: string | null };
}

export function pamSummary(result: PamResult, opts: SummaryOptions): string {
  const k = result.kpis;
  const L: string[] = [];
  L.push('# Privileged access hygiene summary', '');
  L.push(`Dataset: ${opts.datasetLabel}`, '');
  L.push('## Sources', '');
  L.push(`- Privileged accounts: ${opts.sources.accounts}`);
  L.push(`- Vault targets: ${opts.sources.targets ?? 'Not supplied'}`);
  L.push(`- HR snapshot: ${opts.sources.hr ?? 'Not supplied'}`);
  L.push(`- Reference date: ${result.asOf}`);
  L.push(
    `- Settings: stale target ${result.settings.staleTargetDays} days, rotation age ${result.settings.rotationAgeDays} days, stale logon ${result.settings.staleLogonDays} days, expected break-glass accounts ${result.settings.expectedBreakGlass}`,
    '',
  );
  L.push('## Summary', '');
  L.push('| Measure | Value |', '|---|---|');
  L.push(`| Privileged accounts | ${k.privilegedAccounts} |`);
  L.push(`| Enabled accounts | ${k.enabledAccounts} |`);
  L.push(`| Standing privileged assignments | ${k.standingAccess} |`);
  L.push(`| Accounts with no owner | ${k.unownedAccounts} |`);
  L.push(`| Stale or unreachable vault targets | ${k.staleTargets} |`);
  L.push(`| Break-glass accounts | ${k.breakGlassCount} (expected ${k.expectedBreakGlass}), ${k.breakGlassStatus.toLowerCase()} |`);
  L.push(`| Total findings | ${k.totalFindings} |`);
  L.push(`| Critical | ${k.bySeverity.Critical} |`);
  L.push(`| High | ${k.bySeverity.High} |`);
  L.push(`| Medium | ${k.bySeverity.Medium} |`);
  L.push(`| Low | ${k.bySeverity.Low} |`, '');
  L.push('## Findings by check', '');
  L.push('| Check | Description | Severity | Findings |', '|---|---|---|---|');
  for (const r of PAM_RULES) L.push(`| ${r.id} | ${mdCell(r.label)} | ${r.severity} | ${k.byRule[r.id] ?? 0} |`);
  L.push('');

  L.push('## Findings by owner', '');
  const owners = [...new Set(result.findings.map((f) => f.owner || 'No owner recorded'))].sort((a, b) =>
    a === 'No owner recorded' ? -1 : b === 'No owner recorded' ? 1 : a.localeCompare(b),
  );
  if (owners.length === 0) L.push('No findings.', '');
  for (const o of owners) {
    const list = result.findings.filter((f) => (f.owner || 'No owner recorded') === o);
    L.push(`### ${o}`, '');
    L.push('| ID | Check | Severity | Account | Target | Detail |', '|---|---|---|---|---|---|');
    for (const f of list) {
      L.push(`| ${f.id} | ${f.ruleId} | ${f.severity} | ${mdCell(f.account)} | ${mdCell(f.target)} | ${mdCell(f.detail)} |`);
    }
    L.push('');
  }

  L.push('## Findings by severity', '');
  for (const sev of ['Critical', 'High', 'Medium', 'Low'] as const) {
    const list = result.findings.filter((f) => f.severity === sev);
    L.push(`### ${sev} (${list.length})`, '');
    if (list.length === 0) {
      L.push('None.', '');
      continue;
    }
    for (const f of list) {
      L.push(`- ${f.id} ${f.ruleId}: ${f.account || f.target}${f.target && f.account ? ` on ${f.target}` : ''}. ${f.detail} Recommended action: ${f.action}`);
    }
    L.push('');
  }
  if (result.notes.length) {
    L.push('## Notes', '');
    for (const n of result.notes) L.push(`- ${n}`);
    L.push('');
  }
  L.push('## PAM owner sign-off', '');
  L.push('| Role | Name | Signature | Date |', '|---|---|---|---|');
  L.push('| PAM owner | | | |', '| Security or audit reviewer | | | |', '');
  L.push('---', '');
  L.push('Generated locally by the PAM Hygiene Checker demo. All processing happens in the browser and nothing is uploaded.', '');
  return L.join('\n');
}
