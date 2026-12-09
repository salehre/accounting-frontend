<script setup lang="ts">
// the switch of the sounds, next to the language list in the header; the choice is remembered in this browser
</script>

<template>
  <button type="button" class="rounded-lg p-2 text-slate-600 hover:bg-slate-100" :title="soundOn ? $t('sound.turnOff') : $t('sound.turnOn')"
          :aria-label="soundOn ? $t('sound.turnOff') : $t('sound.turnOn')" :aria-pressed="soundOn" @click="setSoundOn(!soundOn)">
    <AppIcon :name="soundOn ? 'sound' : 'sound-off'" />
  </button>
</template>