/** Hands a file to the person: the share sheet on a phone, a download elsewhere. False when they closed the share sheet. */
export async function hand(blob: Blob, name: string, share: boolean): Promise<boolean> {
  const file = new File([blob], name, { type: blob.type })
  if (share && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // Refused for another reason, so it is downloaded instead.
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return true
}
