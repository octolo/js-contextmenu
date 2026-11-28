function longMenuItems() {
  return Array.from({ length: 100 }, (_, index) => ({
    label: `Action ${String(index + 1).padStart(3, "0")}`,
    icon: "•"
  }));
}

globalThis.JSContextMenuPresets = {
  file: [
    { label: "Open", icon: "📂" },
    { label: "Upload", icon: "⬆", input: true },
    {
      label: "Share",
      icon: "↗",
      subMenu: [
        { label: "Link", icon: "🔗" },
        { label: "E-mail", icon: "✉" },
        { label: "Copy", icon: "⧉" }
      ]
    },
    { label: "Rename", icon: "✎" },
    { label: "Delete", icon: "×" }
  ],
  editor: [
    { label: "Cut", icon: "✂" },
    { label: "Copy", icon: "⧉" },
    { label: "Paste", icon: "📋" },
    {
      label: "Format",
      icon: "¶",
      subMenu: [
        { label: "Bold", icon: "𝐁" },
        { label: "Italic", icon: "𝐼" },
        { label: "Underline", icon: "U̲" }
      ]
    },
    { label: "Inspect", icon: "⌘", disabled: true }
  ],
  complete: [
    { label: "Copy", icon: "⧉", shortcut: "Ctrl+C", badge: { text: 3 } },
    {
      label: "Paste",
      icon: "📋",
      shortcut: "Ctrl+V",
      badge: { backgroundColor: "#00815a", ariaLabel: "New clipboard content" }
    },
    { type: "separator" },
    {
      type: "checkbox",
      label: "Show hidden files",
      icon: "◉",
      checked: true,
      shortcut: "Ctrl+H"
    },
    {
      type: "radio",
      label: "List view",
      checked: true,
      radioGroup: "view"
    },
    {
      type: "radio",
      label: "Grid view",
      checked: false,
      radioGroup: "view"
    },
    { type: "separator" },
    {
      label: "Sort by",
      icon: "↕",
      subMenu: [
        {
          type: "radio",
          label: "Name",
          checked: true,
          radioGroup: "sort"
        },
        {
          type: "radio",
          label: "Date modified, from the most recent to the oldest",
          checked: false,
          radioGroup: "sort",
          badge: { text: "New", color: "#ffffff", backgroundColor: "#155eef" }
        }
      ]
    },
    {
      label: "All actions",
      icon: "⋯",
      subMenu: longMenuItems()
    },
    { label: "Import a file", icon: "⬆", input: true },
    {
      label: "Review this longer menu label with a notification and a shortcut",
      badge: { text: 2 },
      shortcut: "Ctrl+Shift+R"
    },
    { label: "Delete", icon: "×", disabled: true }
  ],
  long: longMenuItems(),
  simple: [
    { label: "Primary action", icon: "▶" },
    { label: "Settings", icon: "⚙" }
  ],
  sections: [
    { type: "heading", label: "Editing" },
    { label: "Copy", icon: "⧉" },
    { label: "Paste", icon: "📋" },
    { type: "separator" },
    { type: "heading", label: "Organization" },
    {
      label: "Move to",
      icon: "↗",
      subMenu: [
        { type: "heading", label: "Folders" },
        { label: "Documents", icon: "📂" },
        { label: "Archive", icon: "📂" }
      ]
    }
  ],
  styled: [
    { label: "Primary action", icon: "▶" },
    { label: "Settings", icon: "⚙", subMenu: [{ label: "Preferences", icon: "⚙" }] }
  ],
  icons: [
    {
      label: "Unicode",
      icon: "★",
      subMenu: [
        { label: "Favorite", icon: "★" },
        { label: "Share", icon: "↗" },
        { label: "Delete", icon: "×" }
      ]
    },
    {
      label: "Material Symbols",
      icon: { class: "material-symbols-outlined", text: "star" },
      subMenu: [
        { label: "Favorite", icon: { class: "material-symbols-outlined", text: "star" } },
        { label: "Share", icon: { class: "material-symbols-outlined", text: "share" } },
        { label: "Delete", icon: { class: "material-symbols-outlined", text: "delete" } }
      ]
    },
    {
      label: "Font Awesome",
      icon: { class: "fa-solid fa-star" },
      subMenu: [
        { label: "Favorite", icon: { class: "fa-solid fa-star" } },
        { label: "Share", icon: { class: "fa-solid fa-share-nodes" } },
        { label: "Delete", icon: { class: "fa-solid fa-trash" } }
      ]
    }
  ]
};
