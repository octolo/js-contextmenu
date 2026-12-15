import type {
  FormConfig,
  FormNode,
  FormValues
} from "@octolo/js-dynamic-form";

const styleFields = [
  "background",
  "borderColor",
  "color",
  "hoverBackground",
  "hoverColor"
];

const colorLabels: Record<string, string> = {
  background: "Menu background",
  borderColor: "Border and separator",
  color: "Text color",
  hoverBackground: "Hover background",
  hoverColor: "Hover text color"
};

function colorFields(
  name: string,
  label: string,
  values: FormValues
): FormNode {
  const value = values[name];
  return {
    type: "field",
    inputType: "color",
    class: "demo-settings-color",
    name,
    label,
    value: typeof value === "string" ? value : "#000000",
    services: [{
      type: "button",
      name: "resetColor",
      title: `Reset ${label.toLowerCase()}`,
      position: "right",
      icon: { text: "↻" }
    }]
  };
}

function optionalColorFields(name: string, values: FormValues): FormNode {
  const label = colorLabels[name] ?? name;
  const color = values[`${name}Default`];
  if (typeof color !== "string") {
    throw new TypeError(`Missing calculated ${name} color`);
  }
  return {
    type: "row",
    class: "demo-settings-color-override",
    fields: [
      {
        type: "field",
        inputType: "text",
        name,
        label,
        value: typeof values[name] === "string" ? values[name] : "",
        placeholder: color,
        pattern: "#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})",
        maxLength: 7,
        services: [{
          type: "button", name: "resetColor",
          title: `Reset ${label.toLowerCase()}`,
          position: "right", icon: { text: "↻" }
        }]
      },
      {
        type: "field",
        inputType: "color",
        class: "demo-settings-color-picker",
        name: `${name}Picker`,
        label: `Choose ${label.toLowerCase()}`,
        hideLabel: true,
        value: color
      }
    ]
  };
}

export function createSettingsFormConfig(
  values: FormValues
): FormConfig {
  const appearance: FormNode[] = [
    {
      type: "row",
      class: "demo-settings-dimensions",
      fields: [
        {
          type: "field",
          inputType: "select",
          name: "theme",
          label: "Theme",
          value: typeof values.theme === "string"
            ? values.theme
            : "default",
          options: [
            { value: "none", label: "No theme" },
            { value: "default", label: "Default" },
            { value: "glass", label: "Glass" }
          ]
        },
        {
          type: "field",
          inputType: "select",
          name: "size",
          label: "Size",
          value: typeof values.size === "string" ? values.size : "normal",
          options: [
            { value: "small", label: "Small" },
            { value: "normal", label: "Normal" },
            { value: "large", label: "Large" }
          ]
        },
        {
          type: "field",
          inputType: "number",
          name: "radius",
          label: "Radius (rem)",
          min: 0,
          step: 0.01,
          placeholder: "Theme default",
          value: typeof values.radius === "number" ? values.radius : ""
        },
        {
          type: "field",
          inputType: "number",
          name: "borderWidth",
          label: "Border (px)",
          min: 0,
          step: 1,
          placeholder: "Theme default",
          value: typeof values.borderWidth === "number" ? values.borderWidth : ""
        }
      ]
    },
    {
      type: "row",
      class: "demo-settings-flags",
      fields: Object.entries({
        bold: "Bold", italic: "Italic", underline: "Underline"
      }).map(([name, label]): FormNode => ({
        type: "field", inputType: "checkbox", name, label,
        checked: values[name] === true
      }))
    },
    {
      type: "block",
      class: "demo-settings-interaction",
      fields: [
        {
          type: "field", inputType: "checkbox", name: "truncateLabels",
          label: "Truncate titles and subtitles",
          checked: values.truncateLabels === true
        },
        {
          type: "field", inputType: "checkbox", name: "closeOnMouseLeave",
          label: "Close when pointer leaves menu",
          checked: values.closeOnMouseLeave !== false
        }
      ]
    }
  ];
  return {
    name: "Global appearance",
    fields: [
      { type: "fieldset", legend: "Appearance", fields: appearance },
      {
        type: "fieldset",
        legend: "Colors",
        fields: [
          colorFields("primaryColor", "Primary color", values),
          colorFields("secondaryColor", "Secondary color", values),
          {
            type: "block",
            class: "demo-settings-overrides",
            fields: [
              ...styleFields.map((name) => optionalColorFields(name, values)),
              {
                type: "field", inputType: "button",
                name: "clearAdvancedColors", label: "Clear advanced colors",
                hideLabel: true, value: "Clear advanced colors"
              }
            ]
          }
        ]
      }
    ]
  };
}
