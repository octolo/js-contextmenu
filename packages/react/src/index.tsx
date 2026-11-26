import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode
} from "react";
import { createContextMenu } from "@octolo/js-contextmenu";
import type { ContextMenu, ContextMenuOptions, MenuItem } from "@octolo/js-contextmenu";

export type { MenuItem, ContextMenu, ContextMenuOptions } from "@octolo/js-contextmenu";

export function useContextMenu(options?: ContextMenuOptions): ContextMenu {
  const menuRef = useRef<ContextMenu | null>(null);
  if (!menuRef.current) {
    menuRef.current = createContextMenu(options);
  }
  useEffect(() => {
    return () => {
      menuRef.current?.destroy();
      menuRef.current = null;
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
