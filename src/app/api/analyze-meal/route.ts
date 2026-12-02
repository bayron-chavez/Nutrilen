import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/servidor';
import { isSupabaseConfigured } from '@/lib/entorno';
import { analyzeMealImageWithGemini } from '@/lib/gemini';

export const maxDuration = 30;

const MAX_BINARY_BYTES = 2 * 1024 * 1024; // 2 MB (alineado con el bucket meal-photos)
const MAX_BASE64_LENGTH = Math.ceil((MAX_BINARY_BYTES * 4) / 3) + 256;
const MAX_CONTENT_LENGTH = 3 * 1024 * 1024; // 3 MB de cuerpo JSON total
const DAILY_ANALYSIS_LIMIT = 30;
const MINUTE_ANALYSIS_LIMIT = 6;

const requestSchema = z
  .object({
    imageBase64: z
      .string()
      .min(100, 'La imagen es demasiado pequeña o inválida.')
      .max(MAX_BASE64_LENGTH, 'La imagen supera el tamaño máximo permitido (2 MB).')
      .optional(),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
    userContext: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const hasImage = Boolean(data.imageBase64);
    const hasMime = Boolean(data.mimeType);
    const hasText = Boolean(data.userContext && data.userContext.trim().length >= 3);

    if (hasImage !== hasMime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Falta el tipo o el contenido de la imagen enviada.',
      });
    }

    if (!hasImage && !hasText) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Sube una foto del plato o describe tu comida por texto (mínimo 3 caracteres).',
      });
    }
  });

// Rate limiter en memoria por instancia como primera línea de defensa (usuario + IP)
const memoryWindowMap = new Map<string, number[]>();

function checkMemoryRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (memoryWindowMap.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    memoryWindowMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  memoryWindowMap.set(key, timestamps);

  if (memoryWindowMap.size > 1000) {
    for (const [k, list] of memoryWindowMap.entries()) {
      if (list.every((ts) => now - ts >= windowMs)) {
        memoryWindowMap.delete(k);
      }
    }
  }
  return true;
}

function matchesImageMagicBytes(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): boolean {
  if (buffer.length < 12) return false;

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

export async function POST(request: Request) {
  let hasImageRequest = false;
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Supabase aún no está configurado en el servidor.' },
        { status: 503 }
      );
    }

    const contentLength = Number(request.headers.get('content-length') || '0');
    if (contentLength > MAX_CONTENT_LENGTH) {
      return NextResponse.json(
        { error: 'La solicitud excede el tamaño máximo permitido (2 MB por imagen).' },
        { status: 413 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para analizar comidas.' },
        { status: 401 }
      );
    }

    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const clientIp = forwardedFor || request.headers.get('x-real-ip')?.trim() || 'unknown';

    if (
      !checkMemoryRateLimit(`user:${user.id}`, MINUTE_ANALYSIS_LIMIT, 60_000) ||
      (clientIp !== 'unknown' &&
        !checkMemoryRateLimit(`ip:${clientIp}`, MINUTE_ANALYSIS_LIMIT * 2, 60_000))
    ) {
      return NextResponse.json(
        {
          error:
            'Has realizado demasiados análisis seguidos. Espera un minuto antes de volver a intentar.',
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'El cuerpo de la petición no es un JSON válido.' },
        { status: 400 }
      );
    }

    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || 'Los datos enviados no son válidos.',
        },
        { status: 400 }
      );
    }

    let cleanBase64: string | undefined;
    let imageMimeType: 'image/jpeg' | 'image/png' | 'image/webp' | undefined;

    if (parsed.data.imageBase64 && parsed.data.mimeType) {
      hasImageRequest = true;
      cleanBase64 = parsed.data.imageBase64
        .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
        .replace(/\s+/g, '');

      if (
        cleanBase64.length === 0 ||
        cleanBase64.length > MAX_BASE64_LENGTH ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64)
      ) {
        return NextResponse.json(
          { error: 'El formato de la imagen codificada no es válido o supera los 2 MB.' },
          { status: 400 }
        );
      }

      const decodedBuffer = Buffer.from(cleanBase64, 'base64');
      if (decodedBuffer.byteLength > MAX_BINARY_BYTES) {
        return NextResponse.json(
          { error: 'La imagen supera el límite permitido de 2 MB.' },
          { status: 413 }
        );
      }

      if (!matchesImageMagicBytes(decodedBuffer, parsed.data.mimeType)) {
        return NextResponse.json(
          {
            error:
              'El contenido del archivo no corresponde a una imagen JPEG, PNG o WebP válida.',
          },
          { status: 400 }
        );
      }

      imageMimeType = parsed.data.mimeType;
    }

    // Control de cuota distribuida en Postgres (con fallback si aún no se ejecutó la migración RPC)
    const { data: quotaData, error: quotaError } = await supabase.rpc(
      'consume_ai_analysis_quota',
      {
        p_daily_limit: DAILY_ANALYSIS_LIMIT,
        p_minute_limit: MINUTE_ANALYSIS_LIMIT,
      }
    );

    if (!quotaError && quotaData && typeof quotaData === 'object') {
      const quota = quotaData as { allowed?: boolean; reason?: string };
      if (quota.allowed === false) {
        const message =
          quota.reason === 'DAILY_LIMIT'
            ? `Alcanzaste el límite de ${DAILY_ANALYSIS_LIMIT} análisis con IA en 24 horas.`
            : 'Has enviado demasiados análisis en el último minuto. Espera unos segundos.';
        return NextResponse.json({ error: message }, { status: 429 });
      }
    } else if (quotaError && quotaError.code !== 'PGRST202') {
      console.warn('Advertencia al verificar cuota IA:', quotaError.message);
    } else if (quotaError?.code === 'PGRST202') {
      // Fallback básico contando comidas creadas en las últimas 24h si falta el RPC
      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from('comidas')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', sinceIso);

      if ((count ?? 0) >= DAILY_ANALYSIS_LIMIT) {
        return NextResponse.json(
          {
            error: `Alcanzaste el límite diario de ${DAILY_ANALYSIS_LIMIT} registros analizados.`,
          },
          { status: 429 }
        );
      }
    }

    const result = await analyzeMealImageWithGemini({
      imageBase64: cleanBase64,
      mimeType: imageMimeType,
      userContext: parsed.data.userContext,
      signal: request.signal,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'GEMINI_NOT_CONFIGURED') {
        return NextResponse.json(
          {
            error:
              'Falta configurar GEMINI_API_KEY en el servidor (.env.local o variables de entorno en producción).',
          },
          { status: 503 }
        );
      }

      if (error.message === 'NO_FOOD_DETECTED') {
        return NextResponse.json(
          {
            error: hasImageRequest
              ? 'No se detectaron alimentos claros en la foto. Toma una imagen más nítida del plato e intenta de nuevo.'
              : 'No se detectaron alimentos claros en tu descripción. Escribe qué comiste (ej: "2 huevos revueltos con pan tostado") e intenta de nuevo.',
          },
          { status: 422 }
        );
      }

      if (
        error.name === 'AbortError' ||
        error.message.toLowerCase().includes('timeout') ||
        error.message.toLowerCase().includes('timed out')
      ) {
        return NextResponse.json(
          {
            error:
              'El análisis con IA tardó demasiado tiempo. Verifica tu conexión e inténtalo de nuevo.',
          },
          { status: 504 }
        );
      }
    }

    console.error('Error en /api/analyze-meal:', error);
    return NextResponse.json(
      {
        error:
          'No se pudo analizar la comida con IA en este momento. Intenta nuevamente.',
      },
      { status: 500 }
    );
  }
}
