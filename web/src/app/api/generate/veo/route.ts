import { createFalVideoRoute } from '@/lib/fal-video-route';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Veo takes the length as "8s".
export const POST = createFalVideoRoute('veo', { durationAs: 'seconds' });
