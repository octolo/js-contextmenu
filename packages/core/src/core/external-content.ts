import createDOMPurify from "dompurify";
import { addLayoutCleanup, createLayoutElement } from "../layout.ts";
import type { ExternalContent, LayoutElement } from "../types.ts";

export function appendExternalContent(
  parent: LayoutElement,
  content: ExternalContent
): void {
  const doc = parent.ownerDocument;
  const view = doc.defaultView;
  if (!view) throw new TypeError("External content requires a document window");
  const host = createLayoutElement("jscm-block jscm-external", [], {}, undefined, doc);
  parent.append(host);
  if (typeof content === "string") {
    host.textContent = content;
  } else if (typeof content === "function") {
    const cleanup = content(host);
    if (cleanup !== undefined && typeof cleanup !== "function") {
      throw new TypeError("Content mounts must return a cleanup function or undefined");
    }
    if (cleanup) addLayoutCleanup(host, cleanup);
  } else if (content instanceof view.Node) {
    const placeholder = doc.createComment("jscm-external-content");
    content.parentNode?.insertBefore(placeholder, content);
    host.append(content);
    addLayoutCleanup(host, () => {
      if (content.parentNode !== host) return;
      if (placeholder.parentNode) placeholder.replaceWith(content);
      else host.removeChild(content);
    });
  } else if (content && typeof content === "object" && "html" in content &&
    typeof content.html === "string") {
    const fragment = createDOMPurify(view).sanitize(content.html, {
      RETURN_DOM_FRAGMENT: true,
      USE_PROFILES: { html: true },
      FORBID_TAGS: ["style", "iframe", "object", "embed"],
      FORBID_ATTR: ["style"]
    });
    if (!fragment) throw new Error("Unable to sanitize external HTML");
    host.append(fragment);
  } else {
    throw new TypeError("Content must be text, HTML, a DOM node or a mount function");
  }
}
