<script setup lang="ts">
defineProps<{ name: string }>()
// small stroke icons (24x24), no icon library needed
const paths: Record<string, string> = {
  home: 'M3 11l9-7 9 7v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 21v-7h6v7',
  download: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 002 2h13',
  chart: 'M3 3v18h18M8 17v-5M13 17V7M18 17v-8',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  users: 'M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-1a4 4 0 00-3-3.9M16 4.2a3.5 3.5 0 010 6.6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  sound: 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13',
  'sound-off': 'M11 5L6 9H3v6h3l5 4V5zM22 9l-6 6M16 9l6 6',
  support: 'M3 11h3a2 2 0 012 2v3a2 2 0 01-2 2H5a2 2 0 01-2-2v-5zm0 0a9 9 0 1118 0m0 0v5a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM21 16v2a4 4 0 01-4 4h-5',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z',
  logout: 'M15 17l5-5-5-5M20 12H9M12 20H5V4h7',
  unlock: 'M6 11h12v9H6zM8 11V8a4 4 0 017.5-2',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  chevron: 'M9 6l6 6-6 6',
  'chevron-down': 'M6 9l6 6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  x: 'M6 6l12 12M18 6L6 18',
  power: 'M12 3v9M6.4 7a8 8 0 1011.2 0',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  'eye-off': 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.9M6.5 7.5A17 17 0 002 12s4 6 10 6a9.7 9.7 0 004-.9M9.9 9.9a3 3 0 004.2 4.2',
  scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 006 0L5 7zM19 7l-3 7a3 3 0 006 0l-3-7z',
  journal: 'M7 3h7l5 5v13H7V3zM14 3v5h5M10 13h5M10 17h5',
  trending: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  columns: 'M3 4h18v16H3zM12 4v16',
  cheque: 'M3 6h18v12H3zM7 10h6M7 14h3M16 14h2',
  stack: 'M4 4h5v16H4zM10 4h5v16h-5zM16.5 5l4 1-3.5 14-4-1z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 7l2-3h12v3M16 14h2',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  tree: 'M4 4h6v4H4zM14 10h6v4h-6zM14 16h6v4h-6zM7 8v10h7M7 12h7',
  contacts: 'M3 5h18v14H3zM8.5 11.5a2 2 0 100-4 2 2 0 000 4zM5.5 16a3 3 0 016 0M14 9h4M14 13h4',
  ledger: 'M5 3h13a1 1 0 011 1v16a1 1 0 01-1 1H5zM9 3v18M12 8h4M12 12h4M12 16h4',
  bank: 'M3 9l9-5 9 5H3zM5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18',
  coins: 'M9 14a6 4 0 100-8 6 4 0 000 8zM3 10v4c0 2.2 2.7 4 6 4s6-1.8 6-4v-4M15.5 8.2c3 .3 5.5 1.9 5.5 3.8v4c0 1.9-2.4 3.5-5.4 3.8',
  import: 'M3 12h11m0 0l-4-4m4 4l-4 4M17 4h4v16h-4',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33h0a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51h0a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v0a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z',
  'user-cog': 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 019.5-4.9M18 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM18 12.5V14M18 21v1.5M13.7 15.2l1.1.6M21.2 19.2l1.1.6M13.7 19.8l1.1-.6M21.2 15.8l1.1-.6',
  history: 'M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
}
</script>

<template>
  <svg class="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name] ?? ''" />
  </svg>
</template>