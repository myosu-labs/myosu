function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readStockLists(components: unknown[]): string[][] {
  const lists: string[][] = [];
  for (const item of components) {
    if (!isRecord(item) || item.type !== "StockList" || item.version !== 1) continue;
    if (!isRecord(item.props) || !Array.isArray(item.props.stockIds)) continue;
    const ids = item.props.stockIds.filter((id): id is string => typeof id === "string" && id.length > 0);
    if (ids.length === 0) continue;
    lists.push(ids.slice(0, 50));
  }
  return lists;
}
