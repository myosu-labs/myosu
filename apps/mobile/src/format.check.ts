import assert from "node:assert/strict";
import { changeRatio, signedFlow } from "./format.ts";

assert.equal(signedFlow("120000000"), "+1.2억");
assert.equal(signedFlow("75000000"), "+7,500만");
assert.equal(signedFlow("-480000000"), "−4.8억");
assert.equal(signedFlow("0"), "0");
assert.equal(signedFlow(null), "—");
assert.equal(changeRatio("110", "100"), "0.1");
assert.equal(changeRatio("100", null), null);
assert.equal(changeRatio("100", "0"), null);
