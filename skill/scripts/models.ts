#!/usr/bin/env bun
/**
 * Model list for the skill, read from the registry.
 *
 * Usage:
 *   bun run skill/scripts/models.ts            print the block for SKILL.md
 *   bun run skill/scripts/models.ts --write    rewrite that block inside SKILL.md
 *   bun run skill/scripts/models.ts --check    exit 1 when SKILL.md is out of date
 *   bun run skill/scripts/models.ts <id>       one model: rules, limits, official examples
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MENU, CHECKED, findModel } from '../../web/src/lib/registry';
import type { ModelEntry } from '../../web/src/lib/registry';

export const START = '<!-- models:start -->';
export const END = '<!-- models:end -->';

function line(m: ModelEntry): string {
  const how = m.access.via === 'none' ? 'prompt only' : 'can make';
  const tip = m.rules.tip ? ` ${m.rules.tip}` : '';
  return `- **${m.label}** (${m.maker}, ${m.released ?? 'date not printed'}, ${how}).${tip} Source: ${m.source}`;
}

export function modelBlock(): string {
  const image = MENU.filter((m) => m.kind === 'image').map(line);
  const video = MENU.filter((m) => m.kind === 'video').map(line);
  return [
    START,
    `Checked ${CHECKED}. Written from the registry; run \`bun run skill/scripts/models.ts --write\` after it changes.`,
    '',
    '**Image**',
    ...image,
    '',
    '**Video**',
    ...video,
    END,
  ].join('\n');
}

const skillPath = join(import.meta.dir, '..', 'SKILL.md');

export function syncedSkill(text: string): string {
  const a = text.indexOf(START);
  const b = text.indexOf(END);
  if (a < 0 || b < 0) throw new Error('SKILL.md has no model markers');
  return text.slice(0, a) + modelBlock() + text.slice(b + END.length);
}

if (import.meta.main) {
  const arg = process.argv[2];
  if (arg === '--write') {
    writeFileSync(skillPath, syncedSkill(readFileSync(skillPath, 'utf8')));
  } else if (arg === '--check') {
    const text = readFileSync(skillPath, 'utf8');
    if (syncedSkill(text) !== text) {
      console.error('SKILL.md model list is out of date.');
      process.exit(1);
    }
  } else if (arg) {
    const m = findModel(arg);
    if (!m) {
      console.error(`No model named ${arg}.`);
      process.exit(2);
    }
    console.log(JSON.stringify({ id: m.id, label: m.label, apiId: m.apiId, rules: m.rules, limits: m.limits, examples: m.examples, source: m.source, checked: m.checked }, null, 2));
  } else {
    console.log(modelBlock());
  }
}
