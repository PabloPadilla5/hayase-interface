import { transfer } from 'abslink'
import { wrap } from 'abslink/w3c'
import { toast } from 'svelte-sonner'

import Worker from './screenshot.worker?worker'

import type { Media } from '#lib/modules/anilist'
import type { ResolvedFile } from './resolver'
import type { Encode } from './screenshot.worker'
import type { Track } from '../../../../app'
import type { SessionMetadata, SubtitleTrack } from 'native'

import { canPickFolder, saveScreenshot } from '#lib/modules/screenshots'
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

let encoder: ReturnType<typeof wrap<Encode>> | undefined

export async function screenshot (video: CanvasImageSource, videoWidth: number, videoHeight: number) {
  // small, and reuses its id so that consecutive screenshots don't stack notifications
  const notification = { id: 'screenshot', duration: 1000, class: '!w-fit !px-3 !py-2' }
  try {
    const name = `screenshot_${Date.now()}.png`
    // only the video frame is drawn, so subtitles and notifications never end up in the image
    const canvas = new OffscreenCanvas(videoWidth, videoHeight)
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    const frame = canvas.transferToImageBitmap()
    // on the main thread browsers only encode while it's idle, which can take many seconds during playback
    encoder ??= wrap<Encode>(new Worker({ name: 'screenshot' }))
    const encoded = encoder(transfer(frame, [frame]))
    if (SUPPORTS.isMobile) {
      const blob = await encoded
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })])
      toast.success('Screenshot copied', notification)
    } else {
      await saveScreenshot(name, encoded)
      toast.success('Screenshot saved', notification)
    }
  } catch (error) {
    // folder picker was closed
    if (error instanceof DOMException && error.name === 'AbortError') return
    console.error(error)
    toast.error('Failed to save screenshot', {
      description: (error instanceof Error ? error.message : 'Unknown error occurred.') + (canPickFolder && !SUPPORTS.isMobile ? '\nYou can change the screenshot folder in the player settings.' : ''),
      duration: 5000
    })
  }
}
