/**
 * Prepare a resident's photo for upload.
 *
 * Every photo is redrawn in the browser and saved as a JPEG of at most
 * 2048px on its longest side. That keeps phone photos well under the
 * backend's 5 MB limit, and drops the hidden details (EXIF) a camera stores
 * in the file, such as the exact GPS position and the phone model.
 */

/** Photo types the backend accepts. */
export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Reporter photos allowed per report. */
export const MAX_REPORT_PHOTOS = 3

/** The backend's size limit. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

const MAX_SIDE = 2048
const QUALITIES = [0.85, 0.7, 0.55]

export class PhotoError extends Error {
  readonly reason: 'type' | 'unreadable' | 'tooLarge'

  constructor(reason: PhotoError['reason']) {
    super(reason)
    this.name = 'PhotoError'
    this.reason = reason
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/** Shrink and clean a photo. Throws a PhotoError when it cannot be used. */
export async function prepareReportPhoto(file: File): Promise<Blob> {
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) throw new PhotoError('type')

  let bitmap: ImageBitmap
  try {
    // Turns photos the right way up, as the camera recorded them.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError('unreadable')
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new PhotoError('unreadable')
  // A white background, so transparent PNGs do not turn black as JPEGs.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  for (const quality of QUALITIES) {
    const blob = await toBlob(canvas, quality)
    if (blob && blob.size <= MAX_PHOTO_BYTES) return blob
  }
  throw new PhotoError('tooLarge')
}
