import { NextRequest, NextResponse } from 'next/server';
import { validatePrompt, validateApiKey } from '@/lib/validation';
import { getModel } from '@/lib/registry';

/**
 * Route handler for OpenAI image models. The API model string, the sizes and
 * the qualities come from the registry. Not called against the live API in the
 * build that added it (no key, no spend).
 */
export function createOpenAIImageRoute(modelId: string) {
  const model = getModel(modelId);
  const VALID_SIZES = [...(model.limits.sizes ?? []), 'auto'];
  const VALID_QUALITIES = model.limits.qualities ?? ['auto'];
  const isValidSize = (v: unknown): v is string => typeof v === 'string' && VALID_SIZES.includes(v);
  const isValidQuality = (v: unknown): v is string => typeof v === 'string' && VALID_QUALITIES.includes(v);

  return async function POST(request: NextRequest) {
    try {
      const body = await request.json();
      const { prompt, apiKey } = body;
      const size = body.size ?? model.defaults.size ?? '1024x1024';
      const quality = body.quality ?? model.defaults.quality ?? 'high';

      const promptResult = validatePrompt(prompt);
      if (!promptResult.valid) return promptResult.error;

      const keyResult = validateApiKey(apiKey);
      if (!keyResult.valid) return keyResult.error;

      if (!isValidSize(size)) {
        return NextResponse.json(
          { error: `Invalid size. Must be one of: ${VALID_SIZES.join(', ')}` },
          { status: 400 }
        );
      }
      if (!isValidQuality(quality)) {
        return NextResponse.json(
          { error: `Invalid quality. Must be one of: ${VALID_QUALITIES.join(', ')}` },
          { status: 400 }
        );
      }

      // GPT-Image-2 returns base64-encoded images via b64_json (URL response not supported).
      const response = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keyResult.key}`,
        },
        body: JSON.stringify({
          model: model.apiId,
          prompt: promptResult.sanitized,
          n: 1,
          size,
          quality,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        console.error('OpenAI API error:', error);
        // Return generic message — don't leak upstream API error details to client
        const status = response.status === 401 ? 401 : response.status === 429 ? 429 : 502;
        const msg = status === 401 ? 'Invalid API key' : status === 429 ? 'Rate limit exceeded' : 'Upstream generation failed';
        return NextResponse.json({ error: msg }, { status });
      }

      const data = await response.json();
      const first = data.data?.[0];

      let imageUrl: string | null = null;
      if (first?.b64_json) {
        imageUrl = `data:image/png;base64,${first.b64_json}`;
      } else if (first?.url) {
        imageUrl = first.url;
      }

      if (!imageUrl) {
        return NextResponse.json({ error: 'No image generated' }, { status: 500 });
      }

      return NextResponse.json({
        imageUrl,
        revisedPrompt: first.revised_prompt,
      });
    } catch (error) {
      console.error(`${model.label} generation error:`, error);
      return NextResponse.json(
        { error: 'Internal server error' },
        { status: 500 }
      );
    }
  }
}
