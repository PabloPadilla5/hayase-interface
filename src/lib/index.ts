import { writable } from 'simple-store-svelte'

import type { Media } from './modules/anilist'

export const COMMITS_URL = 'https://api.github.com/repos/hayase-app/interface/commits'
export const WEB_URL = 'https://hayase.watch'
export const SETUP_VERSION = 3
// order matters: when repositories share an extension ID, the first one wins
export const DEFAULT_EXTENSIONS = ['https://exten.pages.dev/index.json', 'gh:abhinavbedi/extensions']

export const searchStore = writable<{episode: number, media: Media, download?: boolean} | undefined>(undefined)
