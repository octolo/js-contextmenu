function longMenuItems() {
  return Array.from({ length: 100 }, (_, index) => ({
    label: `Action ${String(index + 1).padStart(3, "0")}`,
    icon: "•"
  }));
}

function deepTree() {
  const leaves = [
    { type: "heading", label: "At the edge" },
    { label: "Opens to the left when the right side is full" },
    { label: "Moves up when the bottom is full" },
    { label: "Stays inside the viewport" },
    ...Array.from({ length: 8 }, (_, index) => ({ label: `Leaf ${index + 1}` }))
  ];
  return {
    label: "Level 1",
    icon: "▸",
    subMenu: [
      {
        label: "Level 2",
        icon: "▸",
        subMenu: [
          {
            label: "Level 3",
            icon: "▸",
            subMenu: [
              {
                label: "Level 4",
                icon: "▸",
                subMenu: [
                  { label: "Level 5", icon: "▸", subMenu: leaves },
                  { type: "separator" },
                  { label: "Sibling of the deepest menu", icon: "•" }
                ]
              }
            ]
          },
          { label: "Sibling of level 3", icon: "•" }
        ]
      },
      {
        label: "Tall branch",
        icon: "↕",
        subMenu: Array.from({ length: 16 }, (_, index) => ({
          label: `Row ${String(index + 1).padStart(2, "0")}`
        }))
      }
    ]
  };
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
    { type: "heading", label: "Clipboard" },
    { label: "Copy", icon: "⧉", shortcut: "Ctrl+C", badge: { text: 3 } },
    {
      label: "Paste",
      icon: "📋",
      shortcut: "Ctrl+V",
      badge: { backgroundColor: "#00815a", ariaLabel: "New clipboard content" }
    },
    { type: "separator" },
    { type: "heading", label: "Document" },
    {
      label: "Report",
      icon: "▣",
      inlineActions: [
        { name: "pin", label: "Pin document", icon: "★", position: "left" },
        { name: "edit", label: "Edit document", icon: "✎" },
        { name: "archive", label: "Archive document", icon: "▣", disabled: true },
        { name: "delete", label: "Delete document", icon: "×", closeOnActivate: true }
      ]
    },
    { label: "Import a file", icon: "⬆", input: true },
    {
      label: "Review this longer menu label with a notification and a shortcut",
      badge: { text: 2 },
      shortcut: "Ctrl+Shift+R"
    },
    { type: "separator" },
    { type: "heading", label: "View" },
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
    { type: "heading", label: "Placement" },
    deepTree(),
    { type: "separator" },
    { type: "heading", label: "Organize" },
    {
      label: "Sort by",
      icon: "↕",
      subMenu: [
        { type: "heading", label: "Order" },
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
        },
        { type: "separator" },
        { type: "heading", label: "Folder" },
        { label: "Documents", icon: "📂" }
      ]
    },
    {
      label: "All actions",
      icon: "⋯",
      subMenu: longMenuItems()
    },
    { type: "separator" },
    { type: "heading", label: "More" },
    { label: "Rename", icon: "✎", detail: "Change the displayed name" },
    {
      label: "Documentation",
      icon: "?",
      href: "https://github.com/octolo/js-contextmenu",
      target: "_blank"
    },
    { label: "Recent files", icon: "↻" },
    { label: "Locked", icon: "⊘", disabled: true },
    { label: "Delete", icon: "×", danger: true }
  ],
  long: longMenuItems(),
  scroll: [
    { label: "New", icon: "＋" },
    { type: "separator" },
    {
      type: "block",
      lines: 4,
      items: [
        { label: "Notes.txt", icon: "▣" },
        { label: "Budget.xlsx", icon: "▣" },
        { type: "checkbox", label: "Pin", checked: false },
        { label: "Shared", icon: "↗", subMenu: [
          { label: "Team", icon: "👤" },
          { label: "Public", icon: "🔗" }
        ] },
        { type: "heading", label: "Older" },
        { label: "Draft.docx", icon: "▣" },
        { label: "Archive.zip", icon: "▣" },
        { label: "Readme.md", icon: "▣" }
      ]
    },
    { type: "separator" },
    { label: "Properties", icon: "⚙" }
  ],
  simple: [
    { label: "Primary action", icon: "▶" },
    { label: "Settings", icon: "⚙" }
  ],
  dropdown: [
    { label: "Open", icon: "▣" },
    { label: "Settings", icon: "⚙" },
    { label: "Help", icon: "?" }
  ],
  submenu: [
    {
      label: "Share",
      icon: "↗",
      subMenu: [
        { label: "Link", icon: "🔗" },
        { label: "E-mail", icon: "✉" }
      ]
    },
    { label: "Open", icon: "📂" }
  ],
  nested: [deepTree()],
  headings: [
    { type: "heading", label: "File" },
    { label: "New", icon: "＋" },
    { label: "Open", icon: "📂" },
    { type: "heading", label: "Edit" },
    { label: "Undo", icon: "↶" },
    {
      label: "More",
      icon: "⋯",
      subMenu: [
        { type: "heading", label: "Case" },
        { label: "Uppercase" },
        { label: "Lowercase" }
      ]
    }
  ],
  separators: [
    { label: "Cut", icon: "✂" },
    { label: "Copy", icon: "⧉" },
    { type: "separator" },
    { label: "Paste", icon: "📋" },
    { type: "separator" },
    {
      label: "Paste special",
      icon: "📋",
      subMenu: [
        { label: "With formatting" },
        { type: "separator" },
        { label: "As plain text" }
      ]
    }
  ],
  checkbox: [
    { type: "heading", label: "Options" },
    { type: "checkbox", label: "Show hidden files", icon: "◉", checked: true },
    { type: "checkbox", label: "Show extensions", icon: "◉", checked: false },
    { type: "checkbox", label: "Locked", icon: "◉", checked: true, disabled: true }
  ],
  radio: [
    { type: "heading", label: "View" },
    { type: "radio", label: "List", checked: true, radioGroup: "view" },
    { type: "radio", label: "Grid", checked: false, radioGroup: "view" },
    { type: "separator" },
    { type: "heading", label: "Sort" },
    { type: "radio", label: "Name", checked: true, radioGroup: "sort" },
    { type: "radio", label: "Date", checked: false, radioGroup: "sort" },
    { type: "radio", label: "Unavailable", checked: false, radioGroup: "sort", disabled: true }
  ],
  badges: [
    { label: "Messages", icon: "✉", badge: { text: 3 } },
    { label: "Updates", icon: "↻", badge: { backgroundColor: "#00815a", ariaLabel: "New updates" } },
    { label: "Inbox", icon: "⬇", badge: { text: "New", color: "#ffffff", backgroundColor: "#155eef" } },
    { label: "Empty count", icon: "○", badge: { text: 0 } }
  ],
  shortcuts: [
    { label: "Copy", icon: "⧉", shortcut: "Ctrl+C" },
    { label: "Paste", icon: "📋", shortcut: "Ctrl+V" },
    { label: "Select all", icon: "▣", shortcut: "Ctrl+A" }
  ],
  disabled: [
    { label: "Available", icon: "▶" },
    { label: "Unavailable", icon: "⊘", disabled: true },
    { type: "checkbox", label: "Locked option", checked: true, disabled: true },
    { type: "radio", label: "Active choice", checked: true, radioGroup: "mode" },
    { type: "radio", label: "Disabled choice", checked: false, radioGroup: "mode", disabled: true }
  ],
  danger: [
    { label: "Rename", icon: "✎" },
    { label: "Archive", icon: "▣" },
    { type: "separator" },
    { label: "Delete", icon: "×", danger: true }
  ],
  links: [
    {
      label: "Documentation",
      icon: "?",
      href: "https://github.com/octolo/js-contextmenu",
      target: "_blank"
    },
    { label: "Project", icon: "↗", href: "https://github.com/octolo/js-contextmenu" }
  ],
  details: [
    { label: "Rename", icon: "✎", detail: "Change the displayed name" },
    { label: "Duplicate", icon: "⧉", detail: "Make a copy next to this item" },
    { label: "Delete", icon: "×", danger: true, detail: "Remove it for everyone" }
  ],
  lazy: [
    { label: "Recent", icon: "↻" },
    { label: "New document", icon: "📄" }
  ],
  corridor: [
    {
      label: "Share",
      icon: "↗",
      subMenu: [
        { label: "Copy link", icon: "🔗" },
        { label: "E-mail", icon: "✉" },
        { label: "Message", icon: "💬" }
      ]
    },
    {
      label: "Send",
      icon: "➤",
      subMenu: [
        { label: "To the team", icon: "👥" },
        { label: "To me", icon: "👤" }
      ]
    },
    { label: "Open", icon: "📂" }
  ],
  rtl: [
    {
      label: "Share",
      icon: "↗",
      subMenu: [
        { label: "Copy link", icon: "🔗" },
        { label: "E-mail", icon: "✉" }
      ]
    },
    { label: "Rename", icon: "✎", detail: "Change the displayed name" },
    { label: "Delete", icon: "×", danger: true }
  ],
  "inline-actions": [
    {
      label: "Document",
      icon: "▣",
      inlineActions: [
        { name: "pin", label: "Pin document", icon: "★", position: "left" },
        { name: "edit", label: "Edit document", icon: "✎" },
        { name: "delete", label: "Delete document", icon: "×", closeOnActivate: true }
      ]
    },
    {
      label: "More documents",
      icon: "⋯",
      subMenu: [{
        label: "Archive",
        inlineActions: [
          { name: "restore", label: "Restore document", icon: "↶" },
          { name: "remove", label: "Remove document", icon: "×", disabled: true }
        ]
      }]
    }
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
