<template>
  <div />
</template>

<script setup lang="ts">
// The text coach moved to /dashboard/coaching/:id. Keep older links working.
definePageMeta({
  layout: 'app',
  middleware: (to) => navigateTo(`/dashboard/coaching/${String(to.params.id)}`, { replace: true }),
})
</script>
