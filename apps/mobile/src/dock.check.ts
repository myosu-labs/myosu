import assert from "node:assert/strict";
import { dockMode, orderLayerHits, scrollInsetForDock } from "./dock.ts";

assert.equal(dockMode("/explore"), "tabs");
assert.equal(dockMode("/chat"), "composer");
assert.equal(dockMode("/stock/11111111-1111-4111-8111-111111111111"), "order");
assert.equal(dockMode("/search"), "hidden");
assert.equal(dockMode("/login"), "hidden");

assert.equal(orderLayerHits("tabs"), false);
assert.equal(orderLayerHits("composer"), false);
assert.equal(orderLayerHits("order"), true);

assert.equal(scrollInsetForDock("order", 120), 120);
assert.equal(scrollInsetForDock("tabs", 120), 120);
assert.equal(scrollInsetForDock("composer", 120), 120);
assert.equal(scrollInsetForDock("hidden", 120), 0);
