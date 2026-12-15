import {
  useEffect,
  useRef,
  type CSSProperties,
  type RefObject,
  type ReactNode
} from "react";
import {
  createContextMenu,
  createContextMenuDiscovery,
  createTooltipDiscovery
} from "@octolo/js-contextmenu";
import type {
  ContextMenu,
  ContextMenuDiscoveryOptions,
  ContextMenuOptions,
  MenuItem,
  TooltipDiscoveryOptions
} from "@octolo/js-contextmenu";

export type { MenuItem, ContextMenu, ContextMenuOptions } from "@octolo/js-contextmenu";
export type {
  ContextMenuDefinition,
  ContextMenuDiscoveryOptions,
  TooltipAction,
  TooltipDiscoveryOptions
} from "@octolo/js-contextmenu";

export function useContextMenuDiscovery(
  root: RefObject<HTMLElement | null>,
  options?: ContextMenuDiscoveryOptions
): void {
  useEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const discovery = createContextMenuDiscovery(element, options);
    return () => discovery.destroy();
  }, [root, options]);
}

export function useTooltipDiscovery(
  root: RefObject<HTMLElement | null>,
  options?: TooltipDiscoveryOptions
): void {
  useEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const discovery = createTooltipDiscovery(element, options);
    return () => discovery.destroy();
  }, [root, options]);
}

export function useContextMenu(options?: ContextMenuOptions): ContextMenu {
  const menuRef = useRef<ContextMenu | null>(null);
  const lifecycleRef = useRef(0);
  if (!menuRef.current) {
    menuRef.current = createContextMenu(options);
  }
  useEffect(() => {
    lifecycleRef.current += 1;
    const mountedMenu = menuRef.current;
    return () => {
      const cleanupVersion = ++lifecycleRef.current;
      queueMicrotask(() => {
        if (
          lifecycleRef.current !== cleanupVersion ||
          menuRef.current !== mountedMenu
        ) return;
        try {
          mountedMenu?.destroy();
        } finally {
          menuRef.current = null;
        }
      });
    };
  }, []);
  return menuRef.current;
}

export interface ContextMenuTriggerProps {
  items: MenuItem[];
  data?: unknown;
  openEvents?: string[];
  options?: ContextMenuOptions;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function ContextMenuTrigger({
  items,
  data,
  openEvents = ["contextmenu"],
  options,
  className,
  style,
  children
}: ContextMenuTriggerProps) {
  const host = useRef<HTMLDivElement>(null);
  const itemsRef = useRef(items);
  const dataRef = useRef(data);
  itemsRef.current = items;
  dataRef.current = data;

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const menu = createContextMenu(options);
    const unbind = menu.attach(
      el,
      () => ({ items: itemsRef.current, data: dataRef.current }),
      { openEvents }
    );
    return () => {
      unbind();
      menu.destroy();
    };
  }, [options, openEvents]);

  return (
    <div ref={host} className={className} style={style}>
      {children}
    </div>
  );
}
