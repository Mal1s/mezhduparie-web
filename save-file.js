export async function saveFile(file,title) {
  const files=[file]
  try {
    if (navigator.share && navigator.canShare?.({files})) {
      await navigator.share({files,title})
      return
    }
  } catch (error) {
    if (error.name==='AbortError') return
  }
  downloadFile(file)
}

export function downloadFile(file) {
  const url=URL.createObjectURL(file)
  const link=document.createElement('a')
  link.download=file.name
  link.href=url
  document.body.append(link)
  try {link.click()}
  finally {
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30_000)
  }
}
