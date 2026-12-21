// Generates the synthetic Taff Valley Services privileged access demo CSVs.
// Deterministic: running it again produces identical files. All data is fictional.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const q = (v) => {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (headers, rows, { bom = false, delim = ',' } = {}) =>
  (bom ? '\uFEFF' : '') + [headers.join(delim), ...rows.map((r) => headers.map((h) => q(r[h])).join(delim))].join('\r\n') + '\r\n';

const owners = [
  ['TVP01', 'Gethin Howells', 'Active'],
  ['TVP02', 'Elin Watkins', 'Active'],
  ['TVP03', 'Iwan Vaughan', 'Active'],
  ['TVP04', 'Nia Llewellyn', 'Active'],
  ['TVP05', 'Dylan Meredith', 'Active'],
  ['TVP06', 'Megan Bowen', 'Active'],
  ['TVP07', 'Tomos Parry', 'Leaver'], // left the organisation
];

const accounts = [];
const add = (a) =>
  accounts.push({
    AccountName: a.name,
    AccountType: a.type,
    Enabled: a.enabled ?? 'True',
    Owner: a.owner ?? '',
    IsShared: a.shared ?? 'No',
    AssignmentType: a.assign ?? 'Eligible',
    LastLogon: a.logon ?? '2026-12-10',
    BreakGlass: a.bg ?? 'No',
    MfaRegistered: a.mfa ?? 'Yes',
    InVault: a.vault ?? 'Yes',
  });

// 4 standing Domain Admin style accounts (PAM-01).
add({ name: 'adm.rhys.price', type: 'Domain Admin', owner: 'TVP01', assign: 'Standing', logon: '2026-12-15' });
add({ name: 'adm.carys.morgan', type: 'Domain Admin', owner: 'TVP02', assign: 'Standing', logon: '2026-12-01' });
add({ name: 'adm.owain.davies', type: 'Domain Admin', owner: 'TVP03', assign: 'Standing', logon: '2026-11-28' });
add({ name: 'adm.ffion.rees', type: 'Enterprise Admin', owner: 'TVP01', assign: 'Permanent', logon: '2026-12-05' });

// 3 unowned shared accounts (PAM-02).
add({ name: 'svc.shared.backup', type: 'Service Account', shared: 'Yes', logon: '2026-12-12' });
add({ name: 'adm.shared.helpdesk', type: 'Server Admin', shared: 'Yes', logon: '2026-12-09' });
add({ name: 'svc.shared.batch', type: 'Service Account', shared: 'Yes', logon: '2026-12-14' });

// 2 accounts whose owner has left (PAM-03).
add({ name: 'adm.seren.lewis', type: 'Server Admin', owner: 'TVP07', logon: '2026-12-02' });
add({ name: 'svc.payroll.extract', type: 'Service Account', owner: 'TVP07', logon: '2026-12-03' });

// Only 1 break-glass account, and it has no MFA registered (PAM-06 x2).
add({ name: 'breakglass01', type: 'Break Glass', owner: 'TVP01', assign: 'Standing', logon: '2026-03-01', bg: 'Yes', mfa: 'No' });

// PAM-07: 2 enabled accounts with no logon for over 90 days, 2 enabled accounts not held in the vault.
add({ name: 'adm.huw.griffiths', type: 'Server Admin', owner: 'TVP04', logon: '2026-06-14' });
add({ name: 'svc.legacy.report', type: 'Service Account', owner: 'TVP05', logon: '2026-05-02' });
add({ name: 'adm.lowri.edwards', type: 'Database Admin', owner: 'TVP06', logon: '2026-12-08', vault: 'No' });
add({ name: 'svc.sql.agent', type: 'Service Account', owner: 'TVP02', logon: '2026-12-11', vault: 'No' });

// Healthy accounts to reach 45, including 2 disabled ones that must not trigger PAM-07.
const healthyNames = ['gareth.james', 'angharad.powell', 'rhian.lloyd', 'steffan.owen', 'eleri.jenkins', 'aled.phillips', 'cerys.hopkins', 'sioned.havard', 'ieuan.pritchard', 'catrin.roberts', 'geraint.samuel', 'mared.beynon', 'emrys.mathias', 'heledd.walters', 'llinos.francis', 'dewi.pugh', 'anwen.harries', 'macsen.richards', 'tegwen.david', 'bryn.hughes', 'efa.thomas', 'cai.williams', 'nerys.jones', 'osian.evans', 'bethan.prosser', 'gwyn.bevan', 'mari.howells', 'ifan.vaughan', 'alun.meredith', 'eiry.bowen', 'hywel.parry'];
healthyNames.forEach((n, i) => {
  const types = ['Server Admin', 'Database Admin', 'Network Admin', 'Service Account', 'Application Admin'];
  add({
    name: `${types[i % 5] === 'Service Account' ? 'svc' : 'adm'}.${n}`,
    type: types[i % 5],
    owner: owners[i % 6][0],
    enabled: i === 4 || i === 17 ? 'False' : 'True',
    logon: i === 4 ? '2025-11-20' : `2026-12-${String((i % 18) + 1).padStart(2, '0')}`,
    assign: i % 7 === 0 ? 'Checked out' : 'Eligible',
  });
});

// Vault targets: 30.
const targets = [];
const vaulted = accounts.filter((a) => a.InVault === 'Yes').map((a) => a.AccountName);
for (let i = 0; i < 30; i++) {
  const acct = vaulted[i % vaulted.length];
  targets.push({
    TargetName: `TVS-${['DC', 'SQL', 'APP', 'FS', 'NET'][i % 5]}-${String(i + 1).padStart(2, '0')}`,
    AccountName: acct,
    LastCheckOut: `2026-12-${String((i % 15) + 1).padStart(2, '0')}`,
    LastRotation: `2026-11-${String((i % 25) + 1).padStart(2, '0')}`,
    TargetStatus: 'Reachable',
    Owner: accounts.find((a) => a.AccountName === acct)?.Owner ?? '',
  });
}
// PAM-04: 3 targets not checked out for over 90 days, 1 unreachable.
[2, 9, 21].forEach((i, k) => {
  targets[i].LastCheckOut = ['2026-07-30', '2026-06-11', '2026-04-02'][k];
});
targets[15].TargetStatus = 'Unreachable';
// PAM-05: 3 targets whose password rotation is older than 90 days.
[5, 12, 26].forEach((i, k) => {
  targets[i].LastRotation = ['2026-08-01', '2026-05-19', '2026-03-23'][k];
});

const hr = owners.map(([id, name, status]) => ({
  EmployeeId: id,
  AccountName: name.toLowerCase().replace(' ', '.'),
  Status: status,
  EndDate: status === 'Leaver' ? '2026-10-30' : '',
}));

const outputs = {
  'privileged-accounts.csv': csv(
    ['AccountName', 'AccountType', 'Enabled', 'Owner', 'IsShared', 'AssignmentType', 'LastLogon', 'BreakGlass', 'MfaRegistered', 'InVault'],
    accounts,
    { bom: true },
  ),
  'vault-targets.csv': csv(['TargetName', 'AccountName', 'LastCheckOut', 'LastRotation', 'TargetStatus', 'Owner'], targets, { delim: ';' }),
  'hr-snapshot.csv': csv(['EmployeeId', 'AccountName', 'Status', 'EndDate'], hr),
};
for (const dir of ['samples/input', 'src/data']) {
  mkdirSync(join(root, dir), { recursive: true });
  for (const [name, content] of Object.entries(outputs)) writeFileSync(join(root, dir, name), content);
}
console.log('accounts', accounts.length, 'targets', targets.length, 'hr', hr.length);
