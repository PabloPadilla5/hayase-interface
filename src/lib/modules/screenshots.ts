import { get, set } from 'idb-keyval'
import { writable } from 'simple-store-svelte'

import native from './native'

const FOLDER_KEY = 'screenshot-folder'

const hasNativeFolder = !!native.saveScreenshot

// without the desktop app only a folder the user picked can be written to, and that handle can only be persisted in indexedDB
export const canPickFolder = hasNativeFolder || (typeof window !== 'undefined' && 'showDirectoryPicker' in window)

// path in the desktop app, only the name of the folder in browsers
export const screenshotFolder = writable('')

let folder: FileSystemDirectoryHandle | undefined

function setFolder (handle: FileSystemDirectoryHandle) {
  folder = handle
  screenshotFolder.value = handle.name
}

async function load () {
  if (native.getScreenshotFolder) {
    screenshotFolder.value = await native.getScreenshotFolder()
  } else if (canPickFolder) {
    const handle = await get<FileSystemDirectoryHandle>(FOLDER_KEY)
    if (handle && !folder) setFolder(handle)
  }
}

const loaded = load().catch(console.error)

let picking: Promise<FileSystemDirectoryHandle> | undefined

async function pick () {
  const handle = await window.showDirectoryPicker!({ id: 'screenshots', mode: 'readwrite', startIn: 'downloads' })
  setFolder(handle)
  await set(FOLDER_KEY, handle)
  return handle
}

// only one picker can be open at a time, so presses made while it's open share it
function pickHandle () {
  picking ??= pick().finally(() => { picking = undefined })
  return picking
}

export async function pickScreenshotFolder () {
  if (native.selectScreenshotFolder) {
    screenshotFolder.value = await native.selectScreenshotFolder()
  } else {
    await pickHandle()
  }
}

async function getHandle () {
  await loaded
  if (!folder) return await pickHandle()
  const permission = { mode: 'readwrite' } as const
  // permissions can be dropped when the browser restarts
  if (await folder.queryPermission!(permission) !== 'granted' && await folder.requestPermission!(permission) !== 'granted') {
    throw new Error(`No permission to write to the ${folder.name} folder.`)
  }
  return folder
}

// for browsers without a folder picker, this always goes to the browser's own download folder
function download (name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export async function saveScreenshot (name: string, encoded: Promise<Blob>) {
  if (native.saveScreenshot) return await native.saveScreenshot(name, new Uint8Array(await (await encoded).arrayBuffer()))
  if (!canPickFolder) return download(name, await encoded)

  // not one after another, because the picker needs to open while the key press still counts as user activation
  const [blob, handle] = await Promise.all([encoded, getHandle()])
  const file = await handle.getFileHandle(name, { create: true })
  const stream = await file.createWritable()
  await stream.write(blob)
  await stream.close()
}
