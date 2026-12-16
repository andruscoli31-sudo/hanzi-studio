// Informazioni di build (versione, data, commit) lette dalle costanti definite in vite.config.ts.
export interface AppInfo {
  version: string;
  buildDate: string;
  commit: string;
}

export function getAppInfo(): AppInfo {
  return { version: __APP_VERSION__, buildDate: __BUILD_DATE__, commit: __COMMIT__ };
}
