<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <TicketView :ticket-id="Number(route.params.id)" />
</template>