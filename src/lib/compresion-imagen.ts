export interface CompressedImageResult {
  file: File;
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
}

const ALLOWED_INPUT_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_COMPRESSED_BYTES = Math.floor(1.8 * 1024 * 1024); // <= 1.8 MB (bajo el tope de 2 MB)
const HARD_LIMIT_BYTES = 2 * 1024 * 1024;

function canvasToJpegBlob(
  image: HTMLImageElement,
  maxDimension: number,
  quality: number
): Promise<Blob> {
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const targetWidth = Math.max(1, Math.round(image.width * scale));
  const targetHeight = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Tu navegador no permite procesar la imagen en canvas.'));
  }

  ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('No se pudo comprimir la imagen.'));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Redimensiona y comprime iterativamente una foto en el navegador garantizando <= 2 MB
 * antes de enviarla a Gemini y Supabase Storage.
 */
export async function compressMealImage(
  file: File,
  maxDimension = 1024,
  quality = 0.8
): Promise<CompressedImageResult> {
  if (file.type && !ALLOWED_INPUT_MIMES.has(file.type.toLowerCase())) {
    throw new Error(
      'Formato de imagen no compatible. Usa una foto en formato JPEG, PNG o WebP.'
    );
  }

  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(
          new Error('No se pudo leer la imagen seleccionada. Prueba con JPEG, PNG o WebP.')
        );
      img.src = objectUrl;
    });

    const attempts = [
      { dim: maxDimension, q: quality },
      { dim: Math.min(maxDimension, 1024), q: 0.65 },
      { dim: Math.min(maxDimension, 820), q: 0.55 },
      { dim: Math.min(maxDimension, 640), q: 0.45 },
    ];

    let blob: Blob | null = null;
    for (const attempt of attempts) {
      blob = await canvasToJpegBlob(image, attempt.dim, attempt.q);
      if (blob.size <= MAX_COMPRESSED_BYTES) {
        break;
      }
    }

    if (!blob || blob.size > HARD_LIMIT_BYTES) {
      throw new Error('La imagen sigue superando los 2 MB tras comprimirla. Intenta otra foto.');
    }

    const compressedFile = new File([blob], `meal-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No se pudo codificar la imagen comprimida.'));
      reader.readAsDataURL(compressedFile);
    });

    const base64 = dataUrl.split(',')[1] ?? '';

    return {
      file: compressedFile,
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
      originalSizeKB,
      compressedSizeKB: Math.max(1, Math.round(compressedFile.size / 1024)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
