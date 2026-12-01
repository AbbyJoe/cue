<template>
  <div>
    <div ref="frame" class="relative" :style="{ height: `${height}px` }">
      <svg
        :width="width"
        :height="height"
        class="block overflow-visible outline-none"
        role="img"
        :aria-label="`${title}: ${points.length} sessions. Use the left and right arrow keys to read each one.`"
        tabindex="0"
        @pointermove="onPointer"
        @pointerleave="active = null"
        @keydown="onKey"
        @focus="active ??= points.length - 1"
        @blur="active = null"
      >
        <!-- Gridlines and y ticks: hairline, recessive. -->
        <g>
          <template v-for="tick in ticks" :key="tick">
            <line :x1="pad.left" :x2="width - pad.right" :y1="y(tick)" :y2="y(tick)" stroke="#ECEDF0" stroke-width="1" />
            <text :x="pad.left - 10" :y="y(tick)" text-anchor="end" dominant-baseline="middle" class="fill-ink-faint text-[11px] tabular-nums">{{ tick }}</text>
          </template>
        </g>

        <!-- X labels: first, last and a few in between, so they never collide. -->
        <text
          v-for="index in labelIndexes"
          :key="`x-${index}`"
          :x="x(index)"
          :y="height - 6"
          :text-anchor="index === 0 && points.length > 1 ? 'start' : index === points.length - 1 && points.length > 1 ? 'end' : 'middle'"
          class="fill-ink-faint text-[11px]"
        >{{ shortDate(points[index]!.at) }}</text>

        <!-- Crosshair: finds the session nearest the pointer. -->
        <line
          v-if="active != null"
          :x1="x(active)"
          :x2="x(active)"
          :y1="pad.top"
          :y2="height - pad.bottom"
          stroke="#CDD1D8"
          stroke-width="1"
        />

        <path v-if="points.length > 1" :d="path" fill="none" stroke="#2F6BFF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />

        <circle
          v-for="(point, index) in points"
          :key="point.at + index"
          :cx="x(index)"
          :cy="y(point.value)"
          :r="active === index ? 5.5 : 4"
          fill="#2F6BFF"
          stroke="#FFFFFF"
          stroke-width="2"
        />

        <!-- Direct label on the latest point. -->
        <text
          v-if="points.length && active == null"
          :x="x(points.length - 1)"
          :y="y(points.at(-1)!.value) - 12"
          text-anchor="end"
          class="fill-ink text-[12px] font-medium tabular-nums"
        >{{ points.at(-1)!.value.toFixed(1) }}</text>
      </svg>

      <!-- Tooltip: value first, then the session it belongs to. -->
      <div
        v-if="active != null && points[active]"
        class="pointer-events-none absolute z-10 w-max max-w-[14rem] -translate-y-full rounded-xl border border-line bg-surface px-3 py-2 shadow-menu"
        :style="tooltipStyle"
        role="status"
      >
        <p class="flex items-center gap-2 text-sm font-semibold tabular-nums">
          <span class="h-0.5 w-3 rounded-full bg-accent" aria-hidden="true" />
          {{ points[active]!.value.toFixed(1) }}/5
        </p>
        <p class="mt-0.5 text-xs text-ink-soft">{{ points[active]!.label }}</p>
        <p class="text-xs text-ink-faint">{{ longDate(points[active]!.at) }}</p>
      </div>
    </div>

    <details class="mt-3">
      <summary class="cursor-pointer text-[13px] font-medium text-ink-soft hover:text-ink">Show as a table</summary>
      <table class="mt-3 w-full text-left text-[13px]">
        <thead>
          <tr class="border-b border-line text-ink-faint">
            <th class="py-2 font-medium">Date</th>
            <th class="py-2 font-medium">Session</th>
            <th class="py-2 text-right font-medium">{{ title }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(point, index) in [...points].reverse()" :key="point.at + index" class="border-b border-line-faint">
            <td class="py-2 text-ink-soft">{{ longDate(point.at) }}</td>
            <td class="py-2 text-ink-soft">{{ point.label }}</td>
            <td class="py-2 text-right font-medium tabular-nums">{{ point.value.toFixed(1) }}/5</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>

<script setup lang="ts">
interface TrendPoint {
  at: string
  value: number
  label: string
}

const props = defineProps<{
  points: TrendPoint[]
  title: string
}>()

const height = 240
const pad = { top: 20, right: 12, bottom: 28, left: 34 }
const ticks = [1, 2, 3, 4, 5]
const frame = ref<HTMLElement | null>(null)
const width = ref(600)
const active = ref<number | null>(null)
let observer: ResizeObserver | null = null

function x(index: number) {
  const span = width.value - pad.left - pad.right
  if (props.points.length <= 1) return pad.left + span / 2
  return pad.left + (index / (props.points.length - 1)) * span
}

function y(value: number) {
  return pad.top + ((5 - value) / 4) * (height - pad.top - pad.bottom)
}

const path = computed(() => props.points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(' '))

const labelIndexes = computed(() => {
  const count = props.points.length
  if (count === 0) return []
  const slots = Math.max(2, Math.floor((width.value - pad.left - pad.right) / 90))
  if (count <= slots) return props.points.map((_, index) => index)
  const step = (count - 1) / (slots - 1)
  return [...new Set(Array.from({ length: slots }, (_, slot) => Math.round(slot * step)))]
})

const tooltipStyle = computed(() => {
  if (active.value == null) return {}
  const left = Math.min(Math.max(x(active.value) - 70, 0), width.value - 180)
  const top = y(props.points[active.value]!.value) - 12
  return { left: `${left}px`, top: `${top}px` }
})

function onPointer(event: PointerEvent) {
  if (!props.points.length) return
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const px = event.clientX - rect.left
  let nearest = 0
  for (let index = 1; index < props.points.length; index += 1) {
    if (Math.abs(x(index) - px) < Math.abs(x(nearest) - px)) nearest = index
  }
  active.value = nearest
}

function onKey(event: KeyboardEvent) {
  if (!props.points.length) return
  const last = props.points.length - 1
  if (event.key === 'ArrowRight') active.value = Math.min((active.value ?? -1) + 1, last)
  else if (event.key === 'ArrowLeft') active.value = Math.max((active.value ?? last + 1) - 1, 0)
  else if (event.key === 'Escape') active.value = null
  else return
  event.preventDefault()
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function longDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

onMounted(() => {
  const measure = () => {
    if (frame.value) width.value = Math.max(frame.value.clientWidth, 240)
  }
  measure()
  observer = new ResizeObserver(measure)
  if (frame.value) observer.observe(frame.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>
