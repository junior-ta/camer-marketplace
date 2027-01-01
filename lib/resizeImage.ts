// Shrinks a photo in the browser before upload, so a 10 MB phone photo
// becomes a few hundred KB. Runs in client components only.
const MAX_SIDE = 1600

export async function resizeImage(file: File): Promise<File> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file) // also applies the phone's rotation
  } catch {
    throw new Error(`${file.name} can't be read. Use a JPEG, PNG or WebP photo.`)
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Your browser can't process photos")
  // White background, because JPEG has no transparency
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  // JPEG rather than WebP: some browsers (Safari) can't write WebP
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85)
  )
  if (!blob) throw new Error(`${file.name} could not be processed`)
  return new File([blob], "photo.jpg", { type: "image/jpeg" })
}
