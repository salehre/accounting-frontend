<script setup lang="ts">
definePageMeta({ layout: 'platform', middleware: 'platform-auth' })
const route = useRoute()
</script>

<template>
  <TicketView :ticket-id="Number(route.params.id)" platform />
</template>