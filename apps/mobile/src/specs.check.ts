import assert from "node:assert/strict";
import { readStockLists } from "./specs.ts";

const ids = readStockLists([
  { type: "PriceChart", version: 1, props: { stockId: "nope" } },
  { type: "StockList", version: 1, props: { stockIds: ["a", 2, ""] } },
  { type: "StockList", version: 2, props: { stockIds: ["b"] } },
  { type: "StockList", version: 1, props: { stockIds: [] } },
]);

assert.deepEqual(ids, [["a"]]);
