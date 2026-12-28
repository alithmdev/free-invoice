// Hands a finished file over. In the installed app the computer asks where it goes; in a browser it lands in the downloads.
// Gives back the name the file got, or null when the person closed that window without saving.
const app = globalThis.__TAURI_INTERNALS__
/** The installed app asks before its window closes, when the page says that something is not saved. */
export const unsaved = (yes) => { app?.invoke('unsaved', { yes }).catch(() => {}) }
/** On the website, on a computer: there is an app to install. */
export const forComputer = !app && matchMedia('(hover: hover) and (pointer: fine)').matches && /Windows NT|Macintosh|Linux/.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent)
export async function give(blob, name) {
  if (app) return app.invoke('save_file', new Uint8Array(await blob.arrayBuffer()), { headers: { name: encodeURIComponent(name) } })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return name
}
