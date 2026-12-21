import type { ColumnDef } from '../shell/columns';

export const ACCOUNT_COLUMNS: ColumnDef[] = [
  { key: 'AccountName', label: 'AccountName', required: true, aliases: ['account name', 'account', 'sam account name', 'privileged account', 'username'] },
  { key: 'AccountType', label: 'AccountType', required: true, aliases: ['account type', 'type', 'privilege', 'role'] },
  { key: 'Enabled', label: 'Enabled', required: true, aliases: ['enabled', 'status', 'account status', 'account enabled'] },
  { key: 'Owner', label: 'Owner', required: false, aliases: ['owner id', 'account owner', 'owned by', 'responsible person'] },
  { key: 'IsShared', label: 'IsShared', required: false, aliases: ['is shared', 'shared', 'shared account'] },
  { key: 'AssignmentType', label: 'AssignmentType', required: false, aliases: ['assignment type', 'assignment', 'access type', 'eligibility'] },
  { key: 'LastLogon', label: 'LastLogon', required: false, aliases: ['last logon', 'last login', 'last sign in', 'last used'] },
  { key: 'BreakGlass', label: 'BreakGlass', required: false, aliases: ['break glass', 'breakglass', 'emergency account', 'is break glass'] },
  { key: 'MfaRegistered', label: 'MfaRegistered', required: false, aliases: ['mfa registered', 'mfa', 'mfa enabled', 'multi factor'] },
  { key: 'InVault', label: 'InVault', required: false, aliases: ['in vault', 'vaulted', 'managed by vault', 'in pam vault'] },
];

export const TARGET_COLUMNS: ColumnDef[] = [
  { key: 'TargetName', label: 'TargetName', required: true, aliases: ['target name', 'target', 'system', 'host', 'device'] },
  { key: 'AccountName', label: 'AccountName', required: true, aliases: ['account name', 'account', 'managed account'] },
  { key: 'LastCheckOut', label: 'LastCheckOut', required: true, aliases: ['last check out', 'last checkout', 'last checked out', 'last used'] },
  { key: 'LastRotation', label: 'LastRotation', required: true, aliases: ['last rotation', 'last password rotation', 'password last set', 'last rotated'] },
  { key: 'TargetStatus', label: 'TargetStatus', required: false, aliases: ['target status', 'status', 'reachability', 'connection status'] },
  { key: 'Owner', label: 'Owner', required: false, aliases: ['owner id', 'target owner'] },
];

export const HR_COLUMNS: ColumnDef[] = [
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'staff id', 'id'] },
  { key: 'AccountName', label: 'AccountName', required: false, aliases: ['account name', 'account', 'username', 'identity name'] },
  { key: 'Status', label: 'Status', required: true, aliases: ['employment status', 'hr status', 'state'] },
  { key: 'EndDate', label: 'EndDate', required: false, aliases: ['end date', 'leave date', 'leaving date', 'termination date'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'mail'] },
];
