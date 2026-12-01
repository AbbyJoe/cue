<template>
  <CoachVoiceRoom :key="interviewId" :interview-id="interviewId" />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'interview',
  // Text coaching lives inside the dashboard now. Keep old ?mode=text links working.
  middleware: (to) => {
    if (to.query.mode === 'text') {
      return navigateTo(`/dashboard/coaching/${String(to.params.id)}`, { replace: true })
    }
  },
})
useHead({ title: 'Coaching' })

const route = useRoute()
const interviewId = computed(() => String(route.params.id))
</script>
