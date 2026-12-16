// Pelengkapan Tab terminal lab (gelombang 2): dipisah dari terminal.ts
// agar UI misi tidak ikut menarik world.ts (mesin dunia) ke chunk klien;
// terminal.ts mengekspor ulang untuk worker/tes.
export const COMMANDS = ['help', 'curl', 'ffuf-lite', 'base64', 'jwt', 'jwt-sign', 'dig', 'grep', 'history', 'clear'] as const;

export function complete(input: string): string[] {
  const first = input.split(/\s+/)[0] ?? '';
  if (input.includes(' ')) return [];
  return COMMANDS.filter((c) => c.startsWith(first) && c !== first);
}
