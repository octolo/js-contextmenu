(() => {
  const ITEM_CONTAINS = [
    "action", "submenu", "checkbox", "radio", "heading", "separator", "block"
  ];
  const CONTENT_CONTAINS = [
    "action", "heading", "separator", "block"
  ];
  const OVERLAY_TRIGGERS = [
    "toast", "snackbar", "dialog", "alert-dialog", "popover", "drawer"
  ];

  const componentCapabilities = {
    menu: { contains: ITEM_CONTAINS, triggers: [] },
    action: { contains: ITEM_CONTAINS, triggers: OVERLAY_TRIGGERS },
    checkbox: { contains: [], triggers: OVERLAY_TRIGGERS },
    radio: { contains: [], triggers: OVERLAY_TRIGGERS },
    heading: { contains: [], triggers: [] },
    separator: { contains: [], triggers: [] },
    block: { contains: CONTENT_CONTAINS, triggers: [] },
    row: { contains: CONTENT_CONTAINS, triggers: OVERLAY_TRIGGERS },
    toast: { contains: CONTENT_CONTAINS, triggers: [] },
    snackbar: { contains: CONTENT_CONTAINS, triggers: [] },
    dialog: { contains: CONTENT_CONTAINS, triggers: [] },
    "alert-dialog": { contains: CONTENT_CONTAINS, triggers: [] },
    popover: { contains: CONTENT_CONTAINS, triggers: [] },
    drawer: { contains: CONTENT_CONTAINS, triggers: [] },
    lightbox: { contains: CONTENT_CONTAINS, triggers: [] },
    tooltip: { contains: CONTENT_CONTAINS, triggers: [] },
    "tooltip-discovery": { contains: CONTENT_CONTAINS, triggers: [] },
    "hover-card": { contains: CONTENT_CONTAINS, triggers: [] }
  };

  const triggerKindMeta = {
    toast: {
      title: "Toast",
      description: "Status notification with levels and progress."
    },
    snackbar: {
      title: "Snackbar",
      description: "Notification with a contextual action."
    },
    dialog: {
      title: "Dialog",
      description: "Modal composition opened by this item."
    },
    "alert-dialog": {
      title: "Alert dialog",
      description: "Confirmation prompt opened by this item."
    },
    popover: {
      title: "Popover",
      description: "Anchored panel opened by this item."
    },
    drawer: {
      title: "Drawer",
      description: "Edge panel opened by this item."
    }
  };

  const itemKindMeta = {
    action: {
      title: "Action",
      description: "Clickable menu or content row.",
      contentTitle: "Row"
    },
    submenu: {
      title: "Submenu",
      description: "Action that opens a nested menu of children.",
      contentTitle: "Submenu"
    },
    checkbox: {
      title: "Checkbox",
      description: "Toggleable checked action.",
      contentTitle: "Checkbox"
    },
    radio: {
      title: "Radio option",
      description: "Single choice inside a radio group.",
      contentTitle: "Radio option"
    },
    heading: {
      title: "Heading",
      description: "Non-clickable section title.",
      contentTitle: "Heading"
    },
    separator: {
      title: "Separator",
      description: "Horizontal rule between items.",
      contentTitle: "Separator"
    },
    block: {
      title: "Block",
      description: "Nested block of rows or items.",
      contentTitle: "Block"
    }
  };

  function capabilitiesFor(kind) {
    return componentCapabilities[kind] ?? { contains: [], triggers: [] };
  }

  function rootCapabilityKind(entryKind) {
    if (entryKind === "row") return "row";
    if (entryKind === "tooltip" || entryKind === "tooltip-discovery") return "row";
    return entryKind;
  }

  function capabilityKindFor(entryKind, node, role) {
    if (role === "root") return rootCapabilityKind(entryKind);
    if (role === "trigger") return node?.trigger?.kind ?? node?.kind ?? entryKind;
    if (!node || node.type === undefined) {
      return entryKind === "menu" ? "action" : "row";
    }
    return node.type;
  }

  globalThis.JSOverlayComponentCapabilities = {
    componentCapabilities,
    triggerKindMeta,
    itemKindMeta,
    capabilitiesFor,
    capabilityKindFor
  };
})();
