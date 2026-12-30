// Comprime fotos en el navegador antes de subirlas.
// Una foto de celular (3-5 MB) queda en ~100 KB, así el plan gratuito rinde mucho más.

async function load(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file) } catch { /* algunos formatos fallan: se usa <img> */ }
  }
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = () => rej(new Error('No se pudo leer la imagen. Probá con una foto JPG o PNG.'))
    img.src = URL.createObjectURL(file)
  })
}

export async function resizeImage(file: Blob, maxSide: number, quality = 0.82): Promise<Blob> {
  const img = await load(file)
  const w = img.width, h = img.height
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', quality))
  if (blob) return blob
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo comprimir la foto.'))), 'image/jpeg', quality))
}

/** Devuelve la versión grande (1200 px) y la miniatura (480 px) */
export async function preparePhoto(file: File) {
  const [big, thumb] = await Promise.all([resizeImage(file, 1200, 0.8), resizeImage(file, 480, 0.75)])
  return { big, thumb }
}
