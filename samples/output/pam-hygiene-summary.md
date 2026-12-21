# Privileged access hygiene summary

Dataset: Taff Valley Services privileged access estate (fictional)

## Sources

- Privileged accounts: privileged-accounts.csv
- Vault targets: vault-targets.csv
- HR snapshot: hr-snapshot.csv
- Reference date: 2026-12-21
- Settings: stale target 90 days, rotation age 90 days, stale logon 90 days, expected break-glass accounts 2

## Summary

| Measure | Value |
|---|---|
| Privileged accounts | 45 |
| Enabled accounts | 43 |
| Standing privileged assignments | 4 |
| Accounts with no owner | 3 |
| Stale or unreachable vault targets | 4 |
| Break-glass accounts | 1 (expected 2), 2 issues |
| Total findings | 22 |
| Critical | 4 |
| High | 11 |
| Medium | 7 |
| Low | 0 |

## Findings by check

| Check | Description | Severity | Findings |
|---|---|---|---|
| PAM-01 | Standing (permanent) privileged assignment where eligible or checked-out access is expected | High | 4 |
| PAM-02 | Shared or privileged account with no owner recorded | High | 3 |
| PAM-03 | Owner is disabled, terminated or missing from HR | Critical | 2 |
| PAM-04 | Vault target not checked out for longer than the stale threshold, or marked unreachable | Medium | 4 |
| PAM-05 | Password rotation older than the rotation threshold | Medium | 3 |
| PAM-06 | Break-glass count differs from expected, or a break-glass account has no MFA or is not vaulted | Critical | 2 |
| PAM-07 | Enabled privileged account with no logon in 90 days, or not held in the vault | High | 4 |

## Findings by owner

### No owner recorded

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P005 | PAM-02 | High | adm.shared.helpdesk |  | Shared account adm.shared.helpdesk has no owner recorded. |
| P006 | PAM-02 | High | svc.shared.backup |  | Shared account svc.shared.backup has no owner recorded. |
| P007 | PAM-02 | High | svc.shared.batch |  | Shared account svc.shared.batch has no owner recorded. |
| P016 | PAM-05 | Medium | adm.shared.helpdesk | TVS-DC-06 | Password last rotated 2026-08-01, 142 days ago (limit 90). |
| P018 | PAM-06 | Critical | breakglass01 |  | 1 break-glass account found, but 2 are expected. |

### TVP01

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P002 | PAM-01 | High | adm.ffion.rees |  | Enterprise Admin account has a permanent assignment rather than eligible or checked-out access. |
| P004 | PAM-01 | High | adm.rhys.price |  | Domain Admin account has a standing assignment rather than eligible or checked-out access. |
| P012 | PAM-04 | Medium | breakglass01 | TVS-NET-10 | Target last checked out 2026-06-11, 193 days ago (limit 90). |
| P014 | PAM-05 | Medium | adm.gareth.james | TVS-APP-13 | Password last rotated 2026-05-19, 216 days ago (limit 90). |
| P017 | PAM-06 | Critical | breakglass01 |  | Break-glass account breakglass01 has no MFA registered. |

### TVP02

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P001 | PAM-01 | High | adm.carys.morgan |  | Domain Admin account has a standing assignment rather than eligible or checked-out access. |
| P022 | PAM-07 | High | svc.sql.agent |  | Enabled privileged account svc.sql.agent is not held in the vault. |

### TVP03

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P003 | PAM-01 | High | adm.owain.davies |  | Domain Admin account has a standing assignment rather than eligible or checked-out access. |
| P011 | PAM-04 | Medium | adm.owain.davies | TVS-APP-03 | Target last checked out 2026-07-30, 144 days ago (limit 90). |
| P015 | PAM-05 | Medium | adm.llinos.francis | TVS-SQL-27 | Password last rotated 2026-03-23, 273 days ago (limit 90). |

### TVP04

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P010 | PAM-04 | Medium | adm.catrin.roberts | TVS-SQL-22 | Target last checked out 2026-04-02, 263 days ago (limit 90). |
| P013 | PAM-04 | Medium | svc.steffan.owen | TVS-DC-16 | Target is marked Unreachable. |
| P019 | PAM-07 | High | adm.huw.griffiths |  | Enabled account last logged on 2026-06-14, 190 days ago (limit 90). |

### TVP05

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P021 | PAM-07 | High | svc.legacy.report |  | Enabled account last logged on 2026-05-02, 233 days ago (limit 90). |

### TVP06

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P020 | PAM-07 | High | adm.lowri.edwards |  | Enabled privileged account adm.lowri.edwards is not held in the vault. |

### TVP07

| ID | Check | Severity | Account | Target | Detail |
|---|---|---|---|---|---|
| P008 | PAM-03 | Critical | adm.seren.lewis |  | Owner TVP07 is marked leaver in the HR snapshot. |
| P009 | PAM-03 | Critical | svc.payroll.extract |  | Owner TVP07 is marked leaver in the HR snapshot. |

## Findings by severity

### Critical (4)

- P008 PAM-03: adm.seren.lewis. Owner TVP07 is marked leaver in the HR snapshot. Recommended action: Reassign ownership to a current member of staff, rotate the credential, and review recent use of the account.
- P009 PAM-03: svc.payroll.extract. Owner TVP07 is marked leaver in the HR snapshot. Recommended action: Reassign ownership to a current member of staff, rotate the credential, and review recent use of the account.
- P017 PAM-06: breakglass01. Break-glass account breakglass01 has no MFA registered. Recommended action: Bring the break-glass accounts back to the agreed standard: the expected number, each protected, vaulted or sealed, and monitored.
- P018 PAM-06: breakglass01. 1 break-glass account found, but 2 are expected. Recommended action: Bring the break-glass accounts back to the agreed standard: the expected number, each protected, vaulted or sealed, and monitored.

### High (11)

- P001 PAM-01: adm.carys.morgan. Domain Admin account has a standing assignment rather than eligible or checked-out access. Recommended action: Move the account to eligible or checked-out access with approval, or record a time-bound exception approved by the PAM owner.
- P002 PAM-01: adm.ffion.rees. Enterprise Admin account has a permanent assignment rather than eligible or checked-out access. Recommended action: Move the account to eligible or checked-out access with approval, or record a time-bound exception approved by the PAM owner.
- P003 PAM-01: adm.owain.davies. Domain Admin account has a standing assignment rather than eligible or checked-out access. Recommended action: Move the account to eligible or checked-out access with approval, or record a time-bound exception approved by the PAM owner.
- P004 PAM-01: adm.rhys.price. Domain Admin account has a standing assignment rather than eligible or checked-out access. Recommended action: Move the account to eligible or checked-out access with approval, or record a time-bound exception approved by the PAM owner.
- P005 PAM-02: adm.shared.helpdesk. Shared account adm.shared.helpdesk has no owner recorded. Recommended action: Assign a named owner who is accountable for the account, its use and its review.
- P006 PAM-02: svc.shared.backup. Shared account svc.shared.backup has no owner recorded. Recommended action: Assign a named owner who is accountable for the account, its use and its review.
- P007 PAM-02: svc.shared.batch. Shared account svc.shared.batch has no owner recorded. Recommended action: Assign a named owner who is accountable for the account, its use and its review.
- P019 PAM-07: adm.huw.griffiths. Enabled account last logged on 2026-06-14, 190 days ago (limit 90). Recommended action: Review whether the account is still needed. Disable it if it is stale, and bring it under vault control if it is not vaulted.
- P020 PAM-07: adm.lowri.edwards. Enabled privileged account adm.lowri.edwards is not held in the vault. Recommended action: Review whether the account is still needed. Disable it if it is stale, and bring it under vault control if it is not vaulted.
- P021 PAM-07: svc.legacy.report. Enabled account last logged on 2026-05-02, 233 days ago (limit 90). Recommended action: Review whether the account is still needed. Disable it if it is stale, and bring it under vault control if it is not vaulted.
- P022 PAM-07: svc.sql.agent. Enabled privileged account svc.sql.agent is not held in the vault. Recommended action: Review whether the account is still needed. Disable it if it is stale, and bring it under vault control if it is not vaulted.

### Medium (7)

- P010 PAM-04: adm.catrin.roberts on TVS-SQL-22. Target last checked out 2026-04-02, 263 days ago (limit 90). Recommended action: Confirm the target is still needed and reachable. Retire it from the vault if it has gone, or fix connectivity.
- P011 PAM-04: adm.owain.davies on TVS-APP-03. Target last checked out 2026-07-30, 144 days ago (limit 90). Recommended action: Confirm the target is still needed and reachable. Retire it from the vault if it has gone, or fix connectivity.
- P012 PAM-04: breakglass01 on TVS-NET-10. Target last checked out 2026-06-11, 193 days ago (limit 90). Recommended action: Confirm the target is still needed and reachable. Retire it from the vault if it has gone, or fix connectivity.
- P013 PAM-04: svc.steffan.owen on TVS-DC-16. Target is marked Unreachable. Recommended action: Confirm the target is still needed and reachable. Retire it from the vault if it has gone, or fix connectivity.
- P014 PAM-05: adm.gareth.james on TVS-APP-13. Password last rotated 2026-05-19, 216 days ago (limit 90). Recommended action: Rotate the credential through the vault and check the rotation schedule is working for this target.
- P015 PAM-05: adm.llinos.francis on TVS-SQL-27. Password last rotated 2026-03-23, 273 days ago (limit 90). Recommended action: Rotate the credential through the vault and check the rotation schedule is working for this target.
- P016 PAM-05: adm.shared.helpdesk on TVS-DC-06. Password last rotated 2026-08-01, 142 days ago (limit 90). Recommended action: Rotate the credential through the vault and check the rotation schedule is working for this target.

### Low (0)

None.

## PAM owner sign-off

| Role | Name | Signature | Date |
|---|---|---|---|
| PAM owner | | | |
| Security or audit reviewer | | | |

---

Generated locally by the PAM Hygiene Checker demo. All processing happens in the browser and nothing is uploaded.
