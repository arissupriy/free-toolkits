// Adapter WebMCP tipis — SATU-SATUNYA berkas yang menyentuh API browser
// WebMCP, karena API-nya masih bergerak (document.modelContext di Chrome
// origin trial; window.toolManager di draf spesifikasi Des 2026).
// Definisi tool internal (agent-tools.json) tidak pernah menyentuh API ini.
export interface AgentToolDef {
  slug: string;
  action: string;
  description: { id: string; en: string };
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; untrustedContentHint: boolean; consequentialHint: boolean };
  safetyClass: string;
  limits: { maxInputChars?: number; maxOutputChars?: number };
}

type ExecuteFn = (slug: string, input: Record<string, unknown>) => Promise<unknown>;
type ConfirmFn = (def: AgentToolDef, input: Record<string, unknown>) => Promise<boolean>;

export function detectWebMcp(env: { document?: any; window?: any } = {}) {
  const doc = env.document ?? (typeof document !== 'undefined' ? document : undefined);
  const win = env.window ?? (typeof window !== 'undefined' ? window : undefined);
  // Draf baru didahulukan: bila Chrome mengirim toolManager, bentuk datar
  // lama dianggap usang.
  if (win?.toolManager?.registerTool) return { shape: 'window-tool-manager' as const, api: win.toolManager };
  if (doc?.modelContext?.registerTool) return { shape: 'document-model-context' as const, api: doc.modelContext };
  return null;
}

export async function registerAgentTools(
  defs: AgentToolDef[],
  opts: { env?: { document?: any; window?: any }; locale?: 'id' | 'en'; execute: ExecuteFn; confirm?: ConfirmFn },
) {
  const detected = detectWebMcp(opts.env ?? {});
  const controller = new AbortController();
  if (!detected) return { shape: null, names: [] as string[], dispose: () => controller.abort() };
  const locale = opts.locale ?? 'id';
  const names: string[] = [];
  for (const def of defs) {
    const execute = async (input: Record<string, unknown>) => {
      // Aksi berdampak wajib konfirmasi UI kita sendiri; draf terbaru
      // tidak lagi menyediakan requestUserInteraction.
      if (def.annotations.consequentialHint) {
        const ok = opts.confirm ? await opts.confirm(def, input ?? {}) : false;
        if (!ok) throw new Error(locale === 'en' ? 'User confirmation required.' : 'Butuh konfirmasi pengguna.');
      }
      return opts.execute(def.slug, input ?? {});
    };
    if (detected.shape === 'window-tool-manager') {
      await detected.api.registerTool({
        name: def.action,
        execute,
        naturalLanguageProperties: {
          title: def.action,
          description: def.description[locale],
          inputSchema: def.inputSchema,
          outputSchema: def.outputSchema,
          annotations: def.annotations,
        },
      }, { signal: controller.signal });
    } else {
      await detected.api.registerTool({
        name: def.action,
        description: def.description[locale],
        inputSchema: def.inputSchema,
        outputSchema: def.outputSchema,
        annotations: def.annotations,
        execute,
      }, { signal: controller.signal });
    }
    names.push(def.action);
  }
  return { shape: detected.shape, names, dispose: () => controller.abort() };
}
