<template>
  <button
    type="button"
    role="checkbox"
    :aria-checked="item.done"
    class="group flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-coach-soft/70"
    @click="emit('toggle')"
  >
    <span
      class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors"
      :class="item.done ? 'border-coach bg-coach text-white' : 'border-line-hover bg-surface group-hover:border-coach'"
      aria-hidden="true"
    >
      <svg v-if="item.done" viewBox="0 0 16 16" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 8.5l3 3 6-7" />
      </svg>
    </span>
    <span class="min-w-0">
      <span class="block text-sm leading-6" :class="item.done ? 'text-ink-faint line-through' : 'text-ink'">{{ item.text }}</span>
      <span v-if="item.source" class="block text-xs text-ink-faint">{{ item.source }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
defineProps<{
  item: { text: string, done: boolean, source: string }
}>()

const emit = defineEmits<{ toggle: [] }>()
</script>
