<script setup>
import { ref } from "vue";
import { ContextMenuTrigger } from "@octolo/js-contextmenu-vue";

const log = ref("Right-click in the area");

const items = [
  { label: "Copy", icon: "⧉", action: () => { log.value = "Copied"; } },
  {
    label: "Organize",
    icon: "📂",
    subMenu: [
      { label: "Move", icon: "→", action: () => { log.value = "Move"; } },
      { label: "Favorite", icon: "★", action: () => { log.value = "Favorite"; } }
    ]
  },
  {
    label: "Import",
    icon: "⬆",
    input: true,
    action: (_data, file) => { log.value = file ? `File: ${file.name}` : "Import"; }
  }
];
</script>

<template>
  <h1>Vue</h1>
  <ContextMenuTrigger :items="items" class="zone">
    Right-click here
  </ContextMenuTrigger>
  <pre>{{ log }}</pre>
</template>
