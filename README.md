# PAM & Privileged Access Hygiene Checker

A 100% client-side, zero-upload browser demo that checks privileged-account, vault target and HR exports for the hygiene gaps audits ask about: standing admin rights, accounts with no owner, owners who have left, stale targets, old passwords, break-glass controls and dormant privileged accounts.

This is a practical demo of identity and access management practice, using fictional privileged access data for **Taff Valley Services**. All sample data is synthetic.

Live demo: [https://rhysj.wales/tools/pam-hygiene-checker/](https://rhysj.wales/tools/pam-hygiene-checker/)

## Privacy & Security Guarantees

- **100% local execution:** CSV parsing, checks and exports all happen in browser memory.
- **Zero network requests:** no backend, telemetry, analytics, CDN fonts or CDN scripts. Fonts fall back to clean system fonts.
- **Strict Content Security Policy (CSP):** `index.html` enforces `default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';`.
- **No browser persistence:** nothing is written to `localStorage`, `sessionStorage`, `IndexedDB` or cookies. Refreshing the page clears everything.
- **Downloads use Blob URLs only**, created in memory.
- **Offline Check pill** in the header reflects `navigator.onLine`.
- **Theme follows your system** light or dark setting. There is no per-app theme toggle.

## Features

- One dropzone per input file, with drag and drop or a keyboard-accessible file picker.
- Column mapper that matches headers by name and common alternatives, lets you fix a wrong match, and flags missing required columns.
- **Load Taff Valley Services demo data** button.
- Adjustable settings: stale target days (default 90), rotation age days (default 90), stale logon days (default 90) and expected break-glass count (default 2).
- KPI cards for privileged accounts, standing access, unowned accounts, stale targets and break-glass status, plus severity counts.
- Findings table with severity filters, check filter, search and sortable columns.
- Exports: `pam-hygiene-findings.csv` and `pam-hygiene-summary.md` for the PAM owner, grouped by owner and by severity.

## Input formats

| File | Required columns | Optional columns |
|---|---|---|
| Privileged accounts | `AccountName`, `AccountType`, `Enabled` | `Owner`, `IsShared`, `AssignmentType` (standing or eligible), `LastLogon`, `BreakGlass`, `MfaRegistered`, `InVault` |
| Vault targets (optional) | `TargetName`, `AccountName`, `LastCheckOut`, `LastRotation` | `TargetStatus`, `Owner` |
| HR snapshot (optional) | `EmployeeId` or `AccountName`, `Status` | `EndDate` |

Dates can be `yyyy-mm-dd` or `dd/mm/yyyy`. Comma, semicolon and tab delimited files are accepted, as are UTF-8 files with a byte order mark. Owners are matched to HR by employee ID, account name or email.

## Checks

| ID | Check | Severity |
|---|---|---|
| PAM-01 | Standing (permanent) privileged assignment where eligible or checked-out access is expected | High |
| PAM-02 | Shared or privileged account with no owner recorded | High |
| PAM-03 | Owner is disabled, terminated or missing from HR | Critical |
| PAM-04 | Vault target not checked out for longer than the stale threshold, or marked unreachable | Medium |
| PAM-05 | Password rotation older than the rotation threshold | Medium |
| PAM-06 | Break-glass count differs from expected, or a break-glass account has no MFA or is not vaulted | Critical |
| PAM-07 | Enabled privileged account with no logon in 90 days, or not held in the vault | High |

Break-glass accounts are recognised by `BreakGlass` = Yes or an account type mentioning break glass or emergency. They are left out of PAM-01, because standing access is expected for them, and are checked by PAM-06 instead. Disabled accounts are left out of PAM-07.

The demo is checked against a fixed reference date of 21 December 2026, so its results always match the committed samples. Your own files are checked against today's date.

## Sample result

Running the demo data gives:

| Measure | Value |
|---|---|
| Privileged accounts | 45 |
| Vault targets | 30 |
| PAM-01 standing privileged assignment | 4 |
| PAM-02 unowned shared account | 3 |
| PAM-03 owner has left | 2 (one owner, two accounts) |
| PAM-04 stale or unreachable target | 4 (3 stale, 1 unreachable) |
| PAM-05 rotation older than 90 days | 3 |
| PAM-06 break-glass issues | 2 (1 account against 2 expected, and no MFA on it) |
| PAM-07 dormant or unvaulted enabled account | 4 (2 dormant, 2 not in the vault) |
| Total findings | 22 (4 Critical, 11 High, 7 Medium, 0 Low) |

The demo inputs and exported results are committed under [`samples/`](./samples):

- `samples/input/privileged-accounts.csv` (UTF-8 with BOM)
- `samples/input/vault-targets.csv` (semicolon delimited)
- `samples/input/hr-snapshot.csv`
- `samples/output/pam-hygiene-findings.csv`
- `samples/output/pam-hygiene-summary.md`

## Files

- `index.html`: CSP and page shell.
- `src/App.tsx`: tool layout and state.
- `src/shell/`: shared zero-upload tool shell, copied verbatim from `iam-three-way-access-reconciler`.
- `src/rules/pam.ts`: checks PAM-01 to PAM-07.
- `src/rules/exports.ts`: findings CSV and Markdown summary builders.
- `src/data/`: column definitions and the demo CSVs.
- `scripts/`: regenerate the demo data and sample outputs (`npm run samples`).

## Local Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

### Testing & Production Build

```bash
# Run the Vitest unit test suite
npm test

# Type-check with TypeScript (strict mode) and build the production bundle
npm run build

# Preview the built static site locally
npm run preview

# Regenerate the demo data and sample outputs
npm run samples
```

## Deployment

`vite.config.ts` uses a relative base path (`base: './'`), so the built `dist/` bundle works when dropped under `rhysj.wales/tools/pam-hygiene-checker/`.

## Ideas for later

- Flag privileged accounts whose password was viewed but never rotated afterwards.
- Compare two exports to show hygiene trends over time.
