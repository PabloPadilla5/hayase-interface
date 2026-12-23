import { get, set } from 'idb-keyval'
import { writable } from 'simple-store-svelte'

const FOLDER_KEY = 'screenshot-folder'

// the web can't write to a path directly, only to a folder the user picked, and that handle can only be persisted in indexedDB
export const canPickFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window

export const screenshotFolder = writable<FileSystemDirectoryHandle | undefined>(undefined)

const loaded = canPickFolder
  ? get<FileSystemDirectoryHandle>(FOLDER_KEY).then(handle => { screenshotFolder.value ??= handle }).catch(console.error)
  : Promise.resolve()

let picking: Promise<FileSystemDirectoryHandle> | undefined

async function pick () {
  const handle = await window.showDirectoryPicker!({ id: 'screenshots', mode: 'readwrite', startIn: 'downloads' })
  screenshotFolder.value = handle
  await set(FOLDER_KEY, handle)
  return handle
}

// only one picker can be open at a time, so presses made while it's open share it
export function pickScreenshotFolder () {
  picking ??= pick().finally(() => { picking = undefined })
  return picking
}

export async function getScreenshotFolder () {
  await loaded
  const handle = screenshotFolder.value
  if (!handle) return await pickScreenshotFolder()
  const permission = { mode: 'readwrite' } as const
  // permissions can be dropped when the app restarts
  if (await handle.queryPermission!(permission) !== 'granted' && await handle.requestPermission!(permission) !== 'granted') {
    throw new Error(`No permission to write to the ${handle.name} folder.`)
  }
  return handle
}

export async function writeScreenshot (folder: FileSystemDirectoryHandle, name: string, blob: Blob) {
  const file = await folder.getFileHandle(name, { create: true })
  const stream = await file.createWritable()
  await stream.write(blob)
  await stream.close()
}

// for browsers without a folder picker, this always goes to the browser's own download folder
export function downloadScreenshot (name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
