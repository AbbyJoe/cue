<template>
  <CoachChat :key="interviewId" :interview-id="interviewId" />
</template>

<script setup lang="ts">
definePageMeta({ layout: 'app' })
useHead({ title: 'Coaching' })

const route = useRoute()
const interviewId = computed(() => String(route.params.id))
</script>
