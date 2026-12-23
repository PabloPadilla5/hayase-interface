<script lang='ts'>
  import CalendarDays from '@lucide/svelte/icons/calendar-days'
  import Tv from '@lucide/svelte/icons/tv'

  import StatusDot from '../../StatusDot.svelte'
  import { Load } from '../img'

  import type { Media } from '#lib/modules/anilist/types'

  import { coverMedium, format, title } from '#lib/modules/anilist/util'
  import { list } from '#lib/modules/auth'
  import { click } from '#lib/modules/navigate'
  import { goto } from '$app/navigation'

  export let media: Media

  function onclick () {
    goto(`/#/app/anime/${media.id}`)
  }

  $: status = list(media)
</script>

<div class='text-foreground cursor-pointer shrink-0 relative pointer-events-auto group/card [content-visibility:auto] [contain-intrinsic-size:auto_11.5rem_auto_323px]' use:click={onclick}>
  <div class='animate-[load-in_0.3s_ease_0s_1] w-[11.5rem] h-[323px] flex flex-col p-4'>
    <div class='h-[13.5rem] rounded ring-custom transition-shadow duration-200 group-hover/card:ring-2 group-focus-visible/card:ring-2'>
      <Load src={coverMedium(media)} alt='cover' class='object-cover size-full rounded' color={media.coverImage?.color} />
    </div>
    <div class='pt-3 font-black text-[.8rem] line-clamp-2'>
      {#if $status}
        <StatusDot variant={$status} />
      {/if}
      {title(media)}
    </div>
    <div class='flex text-muted-foreground mt-auto pt-2 justify-between'>
      <div class='flex text-xs font-medium'>
        <CalendarDays class='w-[1rem] h-[1rem] mr-1 -ml-0.5' />
        {media.seasonYear ?? media.startDate?.year ?? 'TBA'}
      </div>
      <div class='flex text-xs font-medium'>
        {format(media)}
        <Tv class='w-[1rem] h-[1rem] ml-1 -mr-0.5' />
      </div>
    </div>
  </div>
</div>
