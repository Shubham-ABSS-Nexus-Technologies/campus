"use client";

/**
 * Converts raster photo uploads (JPEG / PNG) to lightweight WebP on the client
 * using an offscreen Canvas before uploading. Zero server dependencies (works on
 * both AWS Lightsail Node.js and Cloudflare Workers) and preserves non-raster files.
 */
export async function convertImageToWebp(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<File> {
  const convertibleTypes = new Set(["image/jpeg", "image/jpg", "image/png"]);
  if (!convertibleTypes.has(file.type.toLowerCase())) {
    return file;
  }

  // Skip tiny icons (< 12 KB) to preserve crisp pixels
  if (file.size < 12 * 1024) {
    return file;
  }

  const maxDimension = options?.maxDimension ?? 1600;
  const quality = options?.quality ?? 0.84;

  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image decode failed"));
      image.src = dataUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * scale));
    const targetH = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/webp", quality)
    );

    if (!webpBlob || webpBlob.type !== "image/webp") {
      return file;
    }

    // Only keep WebP if it is actually smaller (or equal) than original
    if (webpBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([webpBlob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
