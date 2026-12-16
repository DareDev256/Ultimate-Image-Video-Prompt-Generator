import { createFalVideoRoute } from '@/lib/fal-video-route';

export const runtime = 'nodejs';
// Polling can take 30s to 5min; raise the server timeout above the platform default.
export const maxDuration = 300;

export const POST = createFalVideoRoute('seedance-2-5', { durationAs: 'string' });
