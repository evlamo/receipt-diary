/** Only the browser knows what happened after the request. */
export async function hand(blob: Blob, name: string, share: boolean): Promise<string> {
  const file = new File([blob], name, { type: blob.type })
  if (share && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'Picture handed to the share sheet.' } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return ''
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return `Asked your browser to save:\n${name}\nLook for it in your downloads.`
}
