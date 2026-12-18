// Phone photos are 3–10 MB. Shrink to a sensible size before keeping them.
export async function shrinkImage(file: Blob, maxSide = 1024, quality = 0.85): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close()
    const out = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', quality))
    return out ?? file
  } catch {
    return file // unknown format (e.g. HEIC in some browsers): keep the original
  }
}
