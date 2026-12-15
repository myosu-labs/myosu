export type DockMode = "tabs" | "composer" | "order";

export function dockMode(path: string): DockMode | "hidden" {
  const parts = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
  if (parts.includes("stock")) return "order";
  if (parts.includes("chat")) return "composer";
  if (parts.includes("home") || parts.includes("explore") || parts.includes("hypothesis")) return "tabs";
  return "hidden";
}

export function orderLayerHits(mode: DockMode): boolean {
  return mode === "order";
}

export function scrollInsetForDock(mode: DockMode | "hidden", dockSpace: number): number {
  return mode === "hidden" ? 0 : dockSpace;
}
