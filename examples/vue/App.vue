<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { ContextMenuTrigger } from "@octolo/js-contextmenu-vue";
import { createTooltip } from "@octolo/js-contextmenu";

const log = ref("Right-click in the area");
const tooltipTarget = ref(null);
let tooltip;
onMounted(() => {
  tooltip = createTooltip(tooltipTarget.value, "A hint from the core API");
});
onUnmounted(() => tooltip.destroy());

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
  <p>Hover over or focus the button for a tooltip:</p>
  <button ref="tooltipTarget" type="button">Show tooltip</button>
  <pre>{{ log }}</pre>
</template>
