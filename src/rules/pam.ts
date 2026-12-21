/**
 * PAM and Privileged Access Hygiene Checker: checks privileged-account, vault target and HR exports.
 * Pure functions, no I/O, so the same code runs in the browser and in Vitest.
 */
import { readField, type ColumnMapping } from '../shell/columns';
import { isInactive, normaliseKey } from '../shell/status';
import type { Severity } from '../shell/severity';

export interface PamRule {
  id: string;
  label: string;
  severity: Severity;
  action: string;
}

export const PAM_RULES: PamRule[] = [
  {
    id: 'PAM-01',
    label: 'Standing (permanent) privileged assignment where eligible or checked-out access is expected',
    severity: 'High',
    action: 'Move the account to eligible or checked-out access with approval, or record a time-bound exception approved by the PAM owner.',
  },
  {
    id: 'PAM-02',
    label: 'Shared or privileged account with no owner recorded',
    severity: 'High',
    action: 'Assign a named owner who is accountable for the account, its use and its review.',
  },
  {
    id: 'PAM-03',
    label: 'Owner is disabled, terminated or missing from HR',
    severity: 'Critical',
    action: 'Reassign ownership to a current member of staff, rotate the credential, and review recent use of the account.',
  },
  {
    id: 'PAM-04',
    label: 'Vault target not checked out for longer than the stale threshold, or marked unreachable',
    severity: 'Medium',
    action: 'Confirm the target is still needed and reachable. Retire it from the vault if it has gone, or fix connectivity.',
  },
  {
    id: 'PAM-05',
    label: 'Password rotation older than the rotation threshold',
    severity: 'Medium',
    action: 'Rotate the credential through the vault and check the rotation schedule is working for this target.',
  },
  {
    id: 'PAM-06',
    label: 'Break-glass count differs from expected, or a break-glass account has no MFA or is not vaulted',
    severity: 'Critical',
    action: 'Bring the break-glass accounts back to the agreed standard: the expected number, each protected, vaulted or sealed, and monitored.',
  },
  {
    id: 'PAM-07',
    label: 'Enabled privileged account with no logon in 90 days, or not held in the vault',
    severity: 'High',
    action: 'Review whether the account is still needed. Disable it if it is stale, and bring it under vault control if it is not vaulted.',
  },
];

const RULE = new Map(PAM_RULES.map((r) => [r.id, r]));

export const DEFAULT_PAM_SETTINGS = {
  staleTargetDays: 90,
  rotationAgeDays: 90,
  staleLogonDays: 90,
  expectedBreakGlass: 2,
};

export interface PamSettings {
  staleTargetDays?: number;
  rotationAgeDays?: number;
  staleLogonDays?: number;
  expectedBreakGlass?: number;
}

export interface PamInputs {
  accounts: { rows: Record<string, string>[]; mapping: ColumnMapping };
  targets?: { rows: Record<string, string>[]; mapping: ColumnMapping } | null;
  hr?: { rows: Record<string, string>[]; mapping: ColumnMapping } | null;
  settings?: PamSettings;
  /** Reference date for age calculations, ISO yyyy-mm-dd. Defaults to today. */
  asOf?: string;
}

export interface PamFinding {
  id: string;
  ruleId: string;
  check: string;
  severity: Severity;
  account: string;
  target: string;
  owner: string;
  detail: string;
  action: string;
}

export interface PamResult {
  findings: PamFinding[];
  asOf: string;
  settings: Required<PamSettings>;
  kpis: {
    privilegedAccounts: number;
    enabledAccounts: number;
    standingAccess: number;
    unownedAccounts: number;
    staleTargets: number;
    breakGlassCount: number;
    expectedBreakGlass: number;
    breakGlassStatus: string;
    totalFindings: number;
    bySeverity: Record<Severity, number>;
    byRule: Record<string, number>;
  };
  notes: string[];
}

const DAY = 86400000;

export function parseDate(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  return null;
}

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function daysBetween(from: number, to: number): number {
  return Math.floor((to - from) / DAY);
}

const yes = (v: string) => /^(y|yes|true|1|shared|x)$/i.test(v.trim());
const no = (v: string) => /^(n|no|false|0)$/i.test(v.trim());
const isEnabled = (v: string) => !isInactive(v);
const isBreakGlass = (row: Record<string, string>, m: ColumnMapping) =>
  yes(readField(row, m, 'BreakGlass')) || /break[\s-]?glass|emergency/i.test(readField(row, m, 'AccountType'));

function positive(n: number | undefined, fallback: number): number {
  return n !== undefined && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export function checkPam(inputs: PamInputs): PamResult {
  const notes: string[] = [];
  const settings: Required<PamSettings> = {
    staleTargetDays: positive(inputs.settings?.staleTargetDays, DEFAULT_PAM_SETTINGS.staleTargetDays),
    rotationAgeDays: positive(inputs.settings?.rotationAgeDays, DEFAULT_PAM_SETTINGS.rotationAgeDays),
    staleLogonDays: positive(inputs.settings?.staleLogonDays, DEFAULT_PAM_SETTINGS.staleLogonDays),
    expectedBreakGlass: positive(inputs.settings?.expectedBreakGlass, DEFAULT_PAM_SETTINGS.expectedBreakGlass),
  };
  const asOf = inputs.asOf ?? new Date().toISOString().slice(0, 10);
  const asOfMs = parseDate(asOf) ?? Date.now();

  const am = inputs.accounts.mapping;
  const accounts = inputs.accounts.rows;
  const findings: PamFinding[] = [];
  let counter = 0;
  const add = (ruleId: string, f: Omit<PamFinding, 'id' | 'ruleId' | 'check' | 'severity' | 'action'>) => {
    const r = RULE.get(ruleId)!;
    counter++;
    findings.push({ id: `P${String(counter).padStart(3, '0')}`, ruleId, check: r.label, severity: r.severity, action: r.action, ...f });
  };

  const hasHr = !!inputs.hr && inputs.hr.rows.length > 0;
  const hrLookup = new Map<string, { status: string; left: boolean }>();
  if (hasHr) {
    const hm = inputs.hr!.mapping;
    for (const r of inputs.hr!.rows) {
      const status = readField(r, hm, 'Status');
      const end = parseDate(readField(r, hm, 'EndDate'));
      const left = isInactive(status) || (end !== null && end <= asOfMs);
      for (const k of [readField(r, hm, 'EmployeeId'), readField(r, hm, 'AccountName'), readField(r, hm, 'Email')]) {
        const key = normaliseKey(k);
        if (key && !hrLookup.has(key)) hrLookup.set(key, { status, left });
      }
    }
  } else {
    notes.push('No HR snapshot was supplied, so owner status could not be checked (PAM-03).');
  }

  let standing = 0;
  let unowned = 0;
  let enabledCount = 0;
  const breakGlass: Record<string, string>[] = [];

  for (const row of accounts) {
    const name = readField(row, am, 'AccountName');
    const owner = readField(row, am, 'Owner');
    const enabled = isEnabled(readField(row, am, 'Enabled'));
    if (enabled) enabledCount++;
    const bg = isBreakGlass(row, am);
    if (bg) breakGlass.push(row);
    const shared = yes(readField(row, am, 'IsShared')) || /shared/i.test(readField(row, am, 'AccountType'));

    // PAM-01
    const assignment = readField(row, am, 'AssignmentType');
    if (!bg && /standing|permanent|persistent|always/i.test(assignment)) {
      standing++;
      add('PAM-01', {
        account: name,
        target: '',
        owner,
        detail: `${readField(row, am, 'AccountType') || 'Privileged'} account has a ${assignment.toLowerCase()} assignment rather than eligible or checked-out access.`,
      });
    }

    // PAM-02
    if (owner === '') {
      unowned++;
      add('PAM-02', {
        account: name,
        target: '',
        owner: '',
        detail: `${shared ? 'Shared' : 'Privileged'} account ${name} has no owner recorded.`,
      });
    } else if (hasHr) {
      // PAM-03
      const hr = hrLookup.get(normaliseKey(owner));
      if (!hr) {
        add('PAM-03', { account: name, target: '', owner, detail: `Owner ${owner} is not in the HR snapshot.` });
      } else if (hr.left) {
        add('PAM-03', {
          account: name,
          target: '',
          owner,
          detail: `Owner ${owner} is marked ${(hr.status || 'terminated').toLowerCase()} in the HR snapshot.`,
        });
      }
    }

    // PAM-06 per break-glass account
    if (bg) {
      const mfa = readField(row, am, 'MfaRegistered');
      const vault = readField(row, am, 'InVault');
      if (mfa !== '' && no(mfa)) {
        add('PAM-06', { account: name, target: '', owner, detail: `Break-glass account ${name} has no MFA registered.` });
      }
      if (vault !== '' && no(vault)) {
        add('PAM-06', { account: name, target: '', owner, detail: `Break-glass account ${name} is not held in the vault.` });
      }
    }

    // PAM-07
    if (enabled && !bg) {
      const last = parseDate(readField(row, am, 'LastLogon'));
      const vault = readField(row, am, 'InVault');
      if (last !== null && daysBetween(last, asOfMs) > settings.staleLogonDays) {
        add('PAM-07', {
          account: name,
          target: '',
          owner,
          detail: `Enabled account last logged on ${isoOf(last)}, ${daysBetween(last, asOfMs)} days ago (limit ${settings.staleLogonDays}).`,
        });
      } else if (last === null && readField(row, am, 'LastLogon') === '' && am.LastLogon) {
        add('PAM-07', { account: name, target: '', owner, detail: 'Enabled account has no recorded logon date.' });
      }
      if (vault !== '' && no(vault)) {
        add('PAM-07', { account: name, target: '', owner, detail: `Enabled privileged account ${name} is not held in the vault.` });
      }
    }
  }

  // PAM-06 count
  const bgCount = breakGlass.length;
  if (bgCount !== settings.expectedBreakGlass) {
    add('PAM-06', {
      account: breakGlass.map((r) => readField(r, am, 'AccountName')).join('; '),
      target: '',
      owner: '',
      detail: `${bgCount} break-glass ${bgCount === 1 ? 'account' : 'accounts'} found, but ${settings.expectedBreakGlass} ${settings.expectedBreakGlass === 1 ? 'is' : 'are'} expected.`,
    });
  }

  // Vault targets: PAM-04 and PAM-05
  let staleTargets = 0;
  const hasTargets = !!inputs.targets && inputs.targets.rows.length > 0;
  if (hasTargets) {
    const tm = inputs.targets!.mapping;
    for (const t of inputs.targets!.rows) {
      const target = readField(t, tm, 'TargetName');
      const account = readField(t, tm, 'AccountName');
      const owner = readField(t, tm, 'Owner');
      const status = readField(t, tm, 'TargetStatus');
      const unreachable = /unreach|offline|fail|error|down/i.test(status);
      const checkout = parseDate(readField(t, tm, 'LastCheckOut'));
      let stale = false;
      if (checkout !== null && daysBetween(checkout, asOfMs) > settings.staleTargetDays) {
        stale = true;
        add('PAM-04', {
          account,
          target,
          owner,
          detail: `Target last checked out ${isoOf(checkout)}, ${daysBetween(checkout, asOfMs)} days ago (limit ${settings.staleTargetDays}).`,
        });
      } else if (checkout === null) {
        stale = true;
        add('PAM-04', { account, target, owner, detail: 'Target has no recorded check-out.' });
      }
      if (unreachable) {
        stale = true;
        add('PAM-04', { account, target, owner, detail: `Target is marked ${status}.` });
      }
      if (stale) staleTargets++;
      const rotation = parseDate(readField(t, tm, 'LastRotation'));
      if (rotation !== null && daysBetween(rotation, asOfMs) > settings.rotationAgeDays) {
        add('PAM-05', {
          account,
          target,
          owner,
          detail: `Password last rotated ${isoOf(rotation)}, ${daysBetween(rotation, asOfMs)} days ago (limit ${settings.rotationAgeDays}).`,
        });
      } else if (rotation === null) {
        add('PAM-05', { account, target, owner, detail: 'Target has no recorded password rotation.' });
      }
    }
  } else {
    notes.push('No vault targets file was supplied, so stale targets and password rotation could not be checked (PAM-04, PAM-05).');
  }

  findings.sort((a, b) => a.ruleId.localeCompare(b.ruleId) || a.account.localeCompare(b.account) || a.target.localeCompare(b.target));
  findings.forEach((f, i) => {
    f.id = `P${String(i + 1).padStart(3, '0')}`;
  });

  const bySeverity: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const byRule: Record<string, number> = {};
  for (const r of PAM_RULES) byRule[r.id] = 0;
  for (const f of findings) {
    bySeverity[f.severity]++;
    byRule[f.ruleId] = (byRule[f.ruleId] ?? 0) + 1;
  }

  const bgIssues = byRule['PAM-06'] ?? 0;
  return {
    findings,
    asOf,
    settings,
    kpis: {
      privilegedAccounts: accounts.length,
      enabledAccounts: enabledCount,
      standingAccess: standing,
      unownedAccounts: unowned,
      staleTargets,
      breakGlassCount: bgCount,
      expectedBreakGlass: settings.expectedBreakGlass,
      breakGlassStatus: bgIssues === 0 ? 'As expected' : `${bgIssues} ${bgIssues === 1 ? 'issue' : 'issues'}`,
      totalFindings: findings.length,
      bySeverity,
      byRule,
    },
    notes,
  };
}
