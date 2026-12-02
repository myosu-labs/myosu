import fs from 'node:fs';
const css = fs.readFileSync(new URL('../../../design/tokens/theme.css', import.meta.url), 'utf8');
const block = css.match(/:root\s*\{([\s\S]*?)\n\}/);
if (!block) throw new Error('no :root');
const map = new Map();
for (const line of block[1].split('\n')) {
  const m = line.match(/^\s*--([A-Za-z0-9-]+):\s*([^;]+);/);
  if (m) map.set('--' + m[1], m[2].trim());
}
const entries = [...map];
const body = entries.map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',').join('\n');
const out = `// Generated from design/tokens/theme.css. Run: node apps/mobile/scripts/sync-theme.mjs
export const css = {
${body}
} as const;

export type CssName = keyof typeof css;

export function px(name: CssName): number {
  const raw = css[name];
  if (!raw.endsWith('px')) {
    throw new Error(name + ' is not a px length');
  }
  return Number(raw.slice(0, -2));
}

export function fontFamily(weight: 400 | 500 | 600 | 700): string {
  if (weight >= 700) return 'Pretendard-Bold';
  if (weight >= 600) return 'Pretendard-SemiBold';
  if (weight >= 500) return 'Pretendard-Medium';
  return 'Pretendard';
}
`;
fs.writeFileSync(new URL('../src/theme.ts', import.meta.url), out);
console.log('theme tokens', entries.length);
