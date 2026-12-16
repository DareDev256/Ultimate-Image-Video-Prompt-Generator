/**
 * Turns the wizard's answers into one prompt, written the way the chosen
 * model's maker asks for it. The old JSON output is gone: no model on the menu
 * asks for JSON, and the order and marks now come from the registry.
 */
import { getModel, composePrompt, type Parts } from './registry';

type FormData = Record<string, string | undefined>;

const low = (s: string | undefined) => (s ?? '').trim().toLowerCase();
const join = (xs: (string | false | undefined)[]) => xs.filter(Boolean).join(', ');

export function wizardParts(f: FormData): Parts {
  const subject = join([
    f['subject.description']?.trim(),
    f['subject.expression'] && `${low(f['subject.expression'])} expression`,
    f['clothing.main'] && `wearing ${low(f['clothing.main'])}`,
    f['clothing.accessories'] && `with ${low(f['clothing.accessories'])}`,
  ]);
  const scene = join([
    f['environment.location'] && `in ${low(f['environment.location'])}`,
    f['environment.condition'] && low(f['environment.condition']),
    f['atmosphere.mood'] && `${low(f['atmosphere.mood'])} mood`,
    f['atmosphere.elements'] && `with ${low(f['atmosphere.elements'])}`,
  ]);
  const light = join([
    f['lighting.source'] && `lit by ${low(f['lighting.source'])}`,
    f['lighting.mood'] && `${low(f['lighting.mood'])} light`,
  ]);
  const style = join([
    f['color.grade'] && `${low(f['color.grade'])} color grade`,
    f['film.grain'] && low(f['film.grain']),
    f['film.format'] && `${low(f['film.format'])} format`,
    f['vibes.reference'] && `in the style of ${f['vibes.reference'].trim()}`,
    f['vibes.description']?.trim(),
  ]);
  const camera = join([
    f['camera.position'] && `shot from ${low(f['camera.position'])}`,
    f['camera.lens'] && `${f['camera.lens'].trim()} lens`,
    f['motion.camera'] && low(f['motion.camera']),
  ]);
  const action = join([f['motion.subject'] && low(f['motion.subject']), f['duration.pacing'] && low(f['duration.pacing'])]);
  return { subject, action, scene, light, style, camera };
}

export function formatWizardPrompt(modelId: string, f: FormData): string {
  return composePrompt(getModel(modelId), wizardParts(f)).text;
}
