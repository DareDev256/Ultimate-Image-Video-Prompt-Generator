/**
 * What a link into the workspace can carry: /studio?app=gen-097, or
 * /studio?p=…&engine=<model id>&shape=16:9. Everything is checked, because a link
 * is typed by strangers.
 */
import type { ModelType } from '@/context/WizardContext';
import { isValidModel } from '../models';
import { isShape } from './compose';

export const MAX_PREFILL_CHARS = 4000;

export interface Prefill {
  app?: string;
  text?: string;
  engine?: ModelType;
  shape?: string;
}

const APP_ID = /^[a-z0-9-]{1,40}$/;

export function parsePrefill(params: URLSearchParams): Prefill {
  const out: Prefill = {};
  const app = params.get('app');
  if (app && APP_ID.test(app)) out.app = app;
  // `prompt` is what older links into Quick mode used; keep reading it.
  const text = (params.get('p') ?? params.get('prompt') ?? '').trim();
  if (text) out.text = text.slice(0, MAX_PREFILL_CHARS);
  const engine = params.get('engine') ?? undefined;
  if (isValidModel(engine)) out.engine = engine;
  const shape = params.get('shape');
  if (shape && isShape(shape)) out.shape = shape;
  return out;
}

export function studioHref(prefill: Prefill): string {
  const q = new URLSearchParams();
  if (prefill.app) q.set('app', prefill.app);
  if (prefill.text) q.set('p', prefill.text.slice(0, MAX_PREFILL_CHARS));
  if (prefill.engine) q.set('engine', prefill.engine);
  if (prefill.shape) q.set('shape', prefill.shape);
  const s = q.toString();
  return s ? `/studio?${s}` : '/studio';
}
