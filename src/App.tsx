import { useMemo, useState } from 'react';
import { AppShell } from './shell/AppShell';
import { ColumnMapper } from './shell/ColumnMapper';
import { DemoButton } from './shell/DemoButton';
import { Dropzone } from './shell/Dropzone';
import { ExportBar } from './shell/ExportBar';
import { FindingsTable, type FindingRow } from './shell/FindingsTable';
import { KpiCards, type Kpi } from './shell/KpiCards';
import { useFileSlot, type FileSlot } from './shell/useFileSlot';
import type { ColumnDef } from './shell/columns';
import { ACCOUNT_COLUMNS, HR_COLUMNS, TARGET_COLUMNS } from './data/columns';
import { DEMO_FILES, DEMO_LABEL } from './data/demo';
import { findingsCsv, pamSummary } from './rules/exports';
import { DEFAULT_PAM_SETTINGS, PAM_RULES, checkPam } from './rules/pam';

const TOOL_NAME = 'PAM Hygiene Checker';
const DEMO_AS_OF = '2026-12-21';

interface SlotViewProps {
  title: string;
  description: string;
  required: boolean;
  slot: FileSlot;
  columns: ColumnDef[];
}

function SlotView({ title, description, required, slot, columns }: SlotViewProps) {
  return (
    <div className="stack">
      <Dropzone
        title={title}
        description={description}
        required={required}
        fileName={slot.fileName}
        rowCount={slot.parsed ? slot.parsed.rows.length : null}
        error={slot.error}
        onFile={(f) => void slot.loadFile(f)}
        onClear={slot.clear}
      />
      {slot.parsed ? (
        <ColumnMapper
          slotTitle={title}
          headers={slot.parsed.headers}
          columns={columns}
          mapping={slot.mapping}
          onChange={slot.setMapping}
        />
      ) : null}
    </div>
  );
}

type SettingKey = keyof typeof DEFAULT_PAM_SETTINGS;

const SETTING_FIELDS: Array<{ key: SettingKey; label: string }> = [
  { key: 'staleTargetDays', label: 'Stale target limit (days)' },
  { key: 'rotationAgeDays', label: 'Rotation age limit (days)' },
  { key: 'staleLogonDays', label: 'Stale logon limit (days)' },
  { key: 'expectedBreakGlass', label: 'Expected break-glass accounts' },
];

const DEFAULT_TEXT = Object.fromEntries(SETTING_FIELDS.map((f) => [f.key, String(DEFAULT_PAM_SETTINGS[f.key])])) as Record<
  SettingKey,
  string
>;

export function App() {
  const accounts = useFileSlot(ACCOUNT_COLUMNS);
  const targets = useFileSlot(TARGET_COLUMNS);
  const hr = useFileSlot(HR_COLUMNS);
  const [ran, setRan] = useState(false);
  const [settingsText, setSettingsText] = useState<Record<SettingKey, string>>(DEFAULT_TEXT);

  const settings = useMemo(() => {
    const out: Record<SettingKey, number> = { ...DEFAULT_PAM_SETTINGS };
    for (const f of SETTING_FIELDS) {
      const n = Number.parseInt(settingsText[f.key], 10);
      if (Number.isFinite(n) && n >= 0) out[f.key] = n;
    }
    return out;
  }, [settingsText]);

  const loadDemo = () => {
    accounts.loadText(DEMO_FILES.accounts.fileName, DEMO_FILES.accounts.text, true);
    targets.loadText(DEMO_FILES.targets.fileName, DEMO_FILES.targets.text, true);
    hr.loadText(DEMO_FILES.hr.fileName, DEMO_FILES.hr.text, true);
    setSettingsText(DEFAULT_TEXT);
    setRan(true);
  };

  const reset = () => {
    accounts.clear();
    targets.clear();
    hr.clear();
    setSettingsText(DEFAULT_TEXT);
    setRan(false);
  };

  const targetsUsable = !!targets.parsed && targets.ready;
  const hrUsable = !!hr.parsed && hr.ready;
  const canRun = accounts.ready && (!targets.parsed || targets.ready) && (!hr.parsed || hr.ready);
  const demoLoaded = accounts.isDemo;

  const result = useMemo(() => {
    if (!ran || !canRun || !accounts.parsed) return null;
    return checkPam({
      accounts: { rows: accounts.parsed.rows, mapping: accounts.mapping },
      targets: targetsUsable && targets.parsed ? { rows: targets.parsed.rows, mapping: targets.mapping } : null,
      hr: hrUsable && hr.parsed ? { rows: hr.parsed.rows, mapping: hr.mapping } : null,
      settings,
      // The demo is checked against a fixed date so its results always match the committed samples.
      asOf: demoLoaded ? DEMO_AS_OF : undefined,
    });
  }, [ran, canRun, accounts.parsed, accounts.mapping, targets.parsed, targets.mapping, hr.parsed, hr.mapping, targetsUsable, hrUsable, settings, demoLoaded]);

  const datasetLabel = demoLoaded ? DEMO_LABEL : 'Uploaded privileged access exports (processed locally)';
  const summaryOptions = {
    datasetLabel,
    sources: {
      accounts: accounts.fileName ?? '',
      targets: targetsUsable ? targets.fileName : null,
      hr: hrUsable ? hr.fileName : null,
    },
  };

  const k: Kpi[] = result
    ? [
        { label: 'Privileged accounts', value: result.kpis.privilegedAccounts, hint: `${result.kpis.enabledAccounts} enabled`, tone: 'info' },
        { label: 'Standing access', value: result.kpis.standingAccess, hint: 'PAM-01', tone: 'warn' },
        { label: 'Unowned accounts', value: result.kpis.unownedAccounts, hint: 'PAM-02', tone: 'warn' },
        { label: 'Stale targets', value: result.kpis.staleTargets, hint: 'PAM-04', tone: 'medium' },
        {
          label: 'Break-glass accounts',
          value: `${result.kpis.breakGlassCount} of ${result.kpis.expectedBreakGlass}`,
          hint: result.kpis.breakGlassStatus,
          tone: result.kpis.breakGlassStatus === 'As expected' ? 'ok' : 'danger',
        },
        { label: 'Critical', value: result.kpis.bySeverity.Critical, tone: 'danger' },
        { label: 'High', value: result.kpis.bySeverity.High, tone: 'warn' },
        { label: 'Medium', value: result.kpis.bySeverity.Medium, tone: 'medium' },
      ]
    : [];

  const findingRows: FindingRow[] = result
    ? result.findings.map((f) => ({
        id: f.id,
        ruleId: f.ruleId,
        severity: f.severity,
        cells: { account: f.account, target: f.target, owner: f.owner, detail: f.detail, action: f.action },
      }))
    : [];

  const warnings = [accounts.parsed, targets.parsed, hr.parsed].flatMap((p) => p?.warnings ?? []);
  const anyFile = !!(accounts.fileName || targets.fileName || hr.fileName);

  return (
    <AppShell toolName={TOOL_NAME}>
      <div className="tool-intro">
        <p className="kicker">IAM demo tool</p>
        <h1>PAM &amp; Privileged Access Hygiene Checker</h1>
        <p className="lead">
          Check a privileged-account export, and optionally vault targets and an HR snapshot, for the hygiene gaps audits
          ask about: standing admin rights, accounts with no owner, owners who have left, stale targets, old passwords,
          break-glass controls and dormant privileged accounts. A practical demo of privileged access hygiene checks. Your
          files are read in this browser tab only.
        </p>
        <div className="button-row">
          <DemoButton onLoad={loadDemo} loaded={demoLoaded} />
          <button type="button" className="btn btn-danger" onClick={reset} disabled={!anyFile}>
            Clear all
          </button>
        </div>
      </div>

      <section className="section" aria-labelledby="inputs-heading">
        <h2 id="inputs-heading">1. Add your exports</h2>
        <p className="muted">
          Load the privileged accounts file. Vault targets and the HR snapshot are optional. Or try the fictional Taff Valley
          Services demo data above.
        </p>
        <div className="slot-grid">
          <SlotView title="Privileged accounts" description="Admin, service and break-glass accounts." required slot={accounts} columns={ACCOUNT_COLUMNS} />
          <SlotView title="Vault targets" description="Systems held in the privileged access vault." required={false} slot={targets} columns={TARGET_COLUMNS} />
          <SlotView title="HR snapshot" description="Owner employment status and end dates." required={false} slot={hr} columns={HR_COLUMNS} />
        </div>
        <div className="field-grid" style={{ marginTop: 20 }}>
          {SETTING_FIELDS.map((f) => (
            <div className="field" key={f.key}>
              <label className="field-label" htmlFor={`setting-${f.key}`}>
                {f.label}
              </label>
              <input
                id={`setting-${f.key}`}
                type="number"
                min={0}
                step={1}
                value={settingsText[f.key]}
                onChange={(e) => setSettingsText((s) => ({ ...s, [f.key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        {warnings.length > 0 ? (
          <div className="notice notice-warn" role="status" style={{ marginTop: 16 }}>
            {warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        ) : null}
        <div className="button-row" style={{ marginTop: 20 }}>
          <button type="button" className="btn btn-primary" disabled={!canRun} onClick={() => setRan(true)}>
            Run hygiene check
          </button>
          {!canRun ? <span className="muted">Load the privileged accounts file and map all required columns to continue.</span> : null}
        </div>
      </section>

      {result ? (
        <>
          <section className="section" aria-labelledby="summary-heading">
            <h2 id="summary-heading">2. Summary</h2>
            <p className="muted">
              {datasetLabel}. Checked as at {result.asOf}. {result.kpis.totalFindings} findings in total.
            </p>
            <KpiCards items={k} />
            {result.notes.length > 0 ? (
              <div className="notice notice-info" style={{ marginTop: 16 }}>
                {result.notes.map((n) => (
                  <div key={n}>{n}</div>
                ))}
              </div>
            ) : null}
          </section>

          <section className="section" aria-labelledby="findings-heading">
            <h2 id="findings-heading">3. Findings</h2>
            <FindingsTable
              rows={findingRows}
              caption="Privileged access hygiene findings"
              rules={PAM_RULES.map((r) => ({ id: r.id, label: r.label }))}
              columns={[
                { key: 'account', label: 'Account' },
                { key: 'target', label: 'Target' },
                { key: 'owner', label: 'Owner' },
                { key: 'detail', label: 'Detail' },
                { key: 'action', label: 'Recommended action' },
              ]}
            />
          </section>

          <section className="section" aria-labelledby="export-heading">
            <h2 id="export-heading">4. Export</h2>
            <p className="muted">Downloads are built in memory in your browser. Nothing is uploaded or stored.</p>
            <ExportBar
              items={[
                { filename: 'pam-hygiene-findings.csv', label: 'Download findings CSV', kind: 'csv', build: () => findingsCsv(result) },
                { filename: 'pam-hygiene-summary.md', label: 'Download hygiene summary', kind: 'markdown', build: () => pamSummary(result, summaryOptions) },
              ]}
              copyMarkdown={() => pamSummary(result, summaryOptions)}
            />
          </section>
        </>
      ) : null}

      <section className="section" aria-labelledby="rules-heading">
        <h2 id="rules-heading">Checks</h2>
        <div className="table-wrap" role="region" aria-label="PAM hygiene checks" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col">Description</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {PAM_RULES.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.id}</td>
                  <td>{r.label}</td>
                  <td>{r.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
