import { toast } from 'svelte-sonner'

import type { Media } from '#lib/modules/anilist'
import type { ResolvedFile } from './resolver'
import type { Track } from '../../../../app'
import type { SessionMetadata, SubtitleTrack } from 'native'

import { canPickFolder, downloadScreenshot, getScreenshotFolder, writeScreenshot } from '#lib/modules/screenshots'
import { SUPPORTS } from '#lib/modules/settings'

export interface MediaInfo {
  file: ResolvedFile
  media: Media
  episode: number
  session: SessionMetadata
}

export function normalizeTracks (_tracks: Track[]) {
  const tracks = [..._tracks]
  const hasEng = tracks.some(track => track.language === 'eng' || track.language === 'en')
  const lang = tracks.map(({ id, language, label, enabled, selected }) => {
    return {
      enabled: enabled ?? selected,
      id,
      language: language || (!hasEng ? 'eng' : 'unk'),
      label: label || 'Default'
    }
  })
  return lang.reduce<Record<string, typeof lang>>((acc, track) => {
    acc[track.language] ??= []
    acc[track.language]!.push(track)
    return acc
  }, {})
}

export function normalizeSubs (_tracks?: Record<number | string, { meta: SubtitleTrack }>) {
  if (!_tracks) return {}
  const hasEng = Object.values(_tracks).some(({ meta }) => meta.language === 'eng' || meta.language === 'en')
  const lang = Object.values(_tracks).map(({ meta }) => ({
    language: meta.language ?? (!hasEng ? 'eng' : 'unk'),
    number: meta.number,
    name: meta.name ?? meta.language ?? (!hasEng ? 'eng' : 'unk')
  }))
  return lang.reduce<Record<string, typeof lang>>((acc, track) => {
    acc[track.language] ??= []
    acc[track.language]!.push(track)
    return acc
  }, {})
}

export async function screenshot (video: CanvasImageSource, videoWidth: number, videoHeight: number) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return
  canvas.width = videoWidth
  canvas.height = videoHeight
  // only the video frame is drawn, so subtitles and notifications never end up in the image
  context.drawImage(video, 0, 0)
  const name = `screenshot_${Date.now()}.png`
  const encoded = new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Failed to encode the image.')), 'image/png'))
  // small, and reuses its id so that consecutive screenshots don't stack notifications
  const notification = { id: 'screenshot', duration: 1000, class: '!w-fit !px-3 !py-2' }
  try {
    if (canPickFolder) {
      const [blob, folder] = await Promise.all([encoded, getScreenshotFolder()])
      await writeScreenshot(folder, name, blob)
      toast.success('Screenshot saved', notification)
    } else if (!SUPPORTS.isMobile) {
      downloadScreenshot(name, await encoded)
      toast.success('Screenshot saved', notification)
    } else {
      const blob = await encoded
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })])
      toast.success('Screenshot copied', notification)
    }
  } catch (error) {
    // folder picker was closed
    if (error instanceof DOMException && error.name === 'AbortError') return
    console.error(error)
    toast.error('Failed to save screenshot', {
      description: (error instanceof Error ? error.message : 'Unknown error occurred.') + (canPickFolder ? '\nYou can change the screenshot folder in the player settings.' : ''),
      duration: 5000
    })
  }
}
