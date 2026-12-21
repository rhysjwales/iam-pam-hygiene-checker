/** Built-in synthetic demo: fictional privileged access data for Taff Valley Services. */
import accountsCsv from './privileged-accounts.csv?raw';
import targetsCsv from './vault-targets.csv?raw';
import hrCsv from './hr-snapshot.csv?raw';

export interface DemoFile {
  fileName: string;
  text: string;
}

export const DEMO_FILES: Record<'accounts' | 'targets' | 'hr', DemoFile> = {
  accounts: { fileName: 'privileged-accounts.csv (demo)', text: accountsCsv },
  targets: { fileName: 'vault-targets.csv (demo)', text: targetsCsv },
  hr: { fileName: 'hr-snapshot.csv (demo)', text: hrCsv },
};

export const DEMO_LABEL = 'Taff Valley Services privileged access estate (fictional)';
