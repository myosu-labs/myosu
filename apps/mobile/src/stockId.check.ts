import assert from "node:assert/strict";
import { ApiError, isStockId, requireStockId } from "./api.ts";

assert.equal(isStockId("11111111-1111-4111-8111-111111111111"), true);
assert.equal(isStockId("005930"), false);
assert.equal(isStockId("search"), false);
assert.equal(requireStockId("11111111-1111-4111-8111-111111111111"), "11111111-1111-4111-8111-111111111111");
assert.throws(() => requireStockId("005930"), (error: unknown) => error instanceof ApiError && error.status === 422);
