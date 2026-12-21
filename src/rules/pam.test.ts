import accountsCsv from '../data/privileged-accounts.csv?raw';
import targetsCsv from '../data/vault-targets.csv?raw';
import hrCsv from '../data/hr-snapshot.csv?raw';
import { describe, expect, it } from 'vitest';
import { autoMapColumns } from '../shell/columns';
import { parseCsv } from '../shell/csvParser';
import { ACCOUNT_COLUMNS, HR_COLUMNS, TARGET_COLUMNS } from '../data/columns';
import { findingsCsv, pamSummary } from './exports';
import { checkPam, type PamInputs } from './pam';

const ASOF = '2026-12-21';

function demoInputs(opts: { targets?: boolean; hr?: boolean; settings?: PamInputs['settings'] } = {}): PamInputs {
  const a = parseCsv(accountsCsv);
  const t = parseCsv(targetsCsv);
  const h = parseCsv(hrCsv);
  return {
    accounts: { rows: a.rows, mapping: autoMapColumns(a.headers, ACCOUNT_COLUMNS) },
    targets: opts.targets === false ? null : { rows: t.rows, mapping: autoMapColumns(t.headers, TARGET_COLUMNS) },
    hr: opts.hr === false ? null : { rows: h.rows, mapping: autoMapColumns(h.headers, HR_COLUMNS) },
    settings: opts.settings,
    asOf: ASOF,
  };
}

const count = (r: ReturnType<typeof checkPam>, id: string) => r.findings.filter((f) => f.ruleId === id).length;

describe('PAM hygiene demo data (Taff Valley Services)', () => {
  const result = checkPam(demoInputs());

  it('loads 45 privileged accounts and 30 vault targets', () => {
    expect(result.kpis.privilegedAccounts).toBe(45);
    expect(parseCsv(targetsCsv).rows).toHaveLength(30);
    expect(result.kpis.enabledAccounts).toBe(43);
  });

  it('PAM-01 finds 4 standing Domain Admin style assignments', () => {
    expect(count(result, 'PAM-01')).toBe(4);
    expect(result.kpis.standingAccess).toBe(4);
  });

  it('PAM-02 finds 3 unowned shared accounts', () => {
    expect(count(result, 'PAM-02')).toBe(3);
    expect(result.kpis.unownedAccounts).toBe(3);
  });

  it('PAM-03 finds 2 accounts whose owner has left', () => {
    const f = result.findings.filter((x) => x.ruleId === 'PAM-03');
    expect(f).toHaveLength(2);
    expect(f.every((x) => x.severity === 'Critical' && x.owner === 'TVP07')).toBe(true);
  });

  it('PAM-04 finds 4 stale or unreachable vault targets', () => {
    expect(count(result, 'PAM-04')).toBe(4);
    expect(result.kpis.staleTargets).toBe(4);
    expect(result.findings.filter((x) => x.ruleId === 'PAM-04' && x.detail.includes('Unreachable'))).toHaveLength(1);
  });

  it('PAM-05 finds 3 targets with password rotation older than 90 days', () => {
    expect(count(result, 'PAM-05')).toBe(3);
  });

  it('PAM-06 finds 1 break-glass account against 2 expected, and no MFA on it', () => {
    expect(count(result, 'PAM-06')).toBe(2);
    expect(result.kpis.breakGlassCount).toBe(1);
    expect(result.kpis.breakGlassStatus).toBe('2 issues');
  });

  it('PAM-07 finds 2 dormant and 2 unvaulted enabled privileged accounts', () => {
    const f = result.findings.filter((x) => x.ruleId === 'PAM-07');
    expect(f).toHaveLength(4);
    expect(f.filter((x) => x.detail.includes('not held in the vault'))).toHaveLength(2);
  });

  it('totals 22 findings with the expected severity split', () => {
    expect(result.kpis.byRule).toEqual({
      'PAM-01': 4,
      'PAM-02': 3,
      'PAM-03': 2,
      'PAM-04': 4,
      'PAM-05': 3,
      'PAM-06': 2,
      'PAM-07': 4,
    });
    expect(result.kpis.totalFindings).toBe(22);
    expect(result.kpis.bySeverity).toEqual({ Critical: 4, High: 11, Medium: 7, Low: 0 });
  });

  it('respects custom settings', () => {
    expect(count(checkPam(demoInputs({ settings: { expectedBreakGlass: 1 } })), 'PAM-06')).toBe(1);
    expect(count(checkPam(demoInputs({ settings: { rotationAgeDays: 400 } })), 'PAM-05')).toBe(0);
    expect(count(checkPam(demoInputs({ settings: { staleTargetDays: 300 } })), 'PAM-04')).toBe(1);
  });

  it('notes when optional files are missing and skips their checks', () => {
    const r = checkPam(demoInputs({ targets: false, hr: false }));
    expect(count(r, 'PAM-03')).toBe(0);
    expect(count(r, 'PAM-04')).toBe(0);
    expect(count(r, 'PAM-05')).toBe(0);
    expect(r.notes).toHaveLength(2);
  });

  it('builds the findings CSV and the summary grouped by owner and severity', () => {
    const csv = findingsCsv(result);
    expect(csv.split('\r\n')[0]).toBe('FindingId,RuleId,Check,Severity,AccountName,TargetName,Owner,Detail,RecommendedAction');
    expect(csv.trim().split('\r\n')).toHaveLength(23);
    const md = pamSummary(result, {
      datasetLabel: 'Taff Valley Services privileged access estate (fictional)',
      sources: { accounts: 'privileged-accounts.csv', targets: 'vault-targets.csv', hr: 'hr-snapshot.csv' },
    });
    expect(md).toContain('## Findings by owner');
    expect(md).toContain('### No owner recorded');
    expect(md).toContain('## Findings by severity');
    expect(md).toContain('### Critical (4)');
  });
});

describe('PAM edge cases', () => {
  const mk = (rows: Record<string, string>[], cols: typeof ACCOUNT_COLUMNS) => ({
    rows,
    mapping: autoMapColumns(Object.keys(rows[0]), cols),
  });

  it('does not flag disabled accounts under PAM-07', () => {
    const r = checkPam({
      accounts: mk([{ AccountName: 'adm.old', AccountType: 'Server Admin', Enabled: 'False', Owner: 'X', LastLogon: '2024-01-01', InVault: 'No' }], ACCOUNT_COLUMNS),
      settings: { expectedBreakGlass: 0 },
      asOf: ASOF,
    });
    expect(count(r, 'PAM-07')).toBe(0);
  });

  it('flags an owner missing from HR and accepts dd/mm/yyyy dates', () => {
    const r = checkPam({
      accounts: mk([{ AccountName: 'adm.a', AccountType: 'Server Admin', Enabled: 'True', Owner: 'GONE1', LastLogon: '01/12/2026' }], ACCOUNT_COLUMNS),
      hr: mk([{ EmployeeId: 'OTHER', Status: 'Active' }], HR_COLUMNS),
      settings: { expectedBreakGlass: 0 },
      asOf: ASOF,
    });
    expect(count(r, 'PAM-03')).toBe(1);
    expect(r.findings.find((f) => f.ruleId === 'PAM-03')?.detail).toContain('not in the HR snapshot');
  });

  it('flags a break-glass account that is not vaulted', () => {
    const r = checkPam({
      accounts: mk(
        [
          { AccountName: 'bg1', AccountType: 'Break Glass', Enabled: 'True', Owner: 'A', BreakGlass: 'Yes', MfaRegistered: 'Yes', InVault: 'Yes' },
          { AccountName: 'bg2', AccountType: 'Break Glass', Enabled: 'True', Owner: 'A', BreakGlass: 'Yes', MfaRegistered: 'Yes', InVault: 'No' },
        ],
        ACCOUNT_COLUMNS,
      ),
      asOf: ASOF,
    });
    expect(count(r, 'PAM-06')).toBe(1);
    expect(r.findings[0].detail).toContain('not held in the vault');
  });
});
