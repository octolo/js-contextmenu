import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ContextMenuTrigger } from "@octolo/js-contextmenu-react";
import { createTooltip, type MenuItem } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/style.css";

function App() {
  const [log, setLog] = useState("Right-click in the area");
  const tooltipTarget = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!tooltipTarget.current) return;
    const tooltip = createTooltip(tooltipTarget.current, "A hint from the core API");
    return () => tooltip.destroy();
  }, []);
  const items = useMemo<MenuItem[]>(
    () => [
      { label: "Copy", icon: "⧉", action: () => setLog("Copied") },
      {
        label: "Organize",
        icon: "📂",
        subMenu: [
          { label: "Move", icon: "→", action: () => setLog("Move") },
          { label: "Favorite", icon: "★", action: () => setLog("Favorite") }
        ]
      },
      {
        label: "Import",
        icon: "⬆",
        input: true,
        action: (_data, file) => setLog(file ? `File: ${file.name}` : "Import")
      }
    ],
    []
  );

  return (
    <>
      <h1>React</h1>
      <ContextMenuTrigger items={items} className="zone">
        Right-click here
      </ContextMenuTrigger>
      <p>Hover over or focus the button for a tooltip:</p>
      <button ref={tooltipTarget} type="button">Show tooltip</button>
      <pre>{log}</pre>
    </>
  );
}

const root = document.querySelector("#app");
if (root) createRoot(root).render(<App />);
