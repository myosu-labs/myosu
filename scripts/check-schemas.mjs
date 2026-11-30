import { readFileSync, readdirSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);

const dir = "packages/schemas/components";
const validators = new Map();

for (const name of readdirSync(dir)) {
  if (!name.endsWith(".schema.json")) continue;
  const schema = JSON.parse(readFileSync(`${dir}/${name}`, "utf8"));
  validators.set(schema.title, ajv.compile(schema));
  console.log(`compiled ${name}`);
}

const stockId = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

const samples = {
  PriceChart: {
    type: "PriceChart",
    version: 1,
    props: { stockId, range: "3M", overlays: ["MA20", "MA60"] },
  },
  TagList: {
    type: "TagList",
    version: 1,
    props: { stockId },
  },
  OrderTicket: {
    type: "OrderTicket",
    version: 1,
    props: { stockId, side: "buy", qty: "1.5", priceType: "market" },
  },
  ConfirmPayment: {
    type: "ConfirmPayment",
    version: 1,
    props: { planId: "pro_monthly" },
  },
  ThemeMap: {
    type: "ThemeMap",
    version: 1,
    props: { market: "KR", period: "1M" },
  },
  RotationQuadrant: {
    type: "RotationQuadrant",
    version: 1,
    props: { universe: "KR", period: "1M" },
  },
  FilingCard: {
    type: "FilingCard",
    version: 1,
    props: { filingId: stockId },
  },
  HypothesisCard: {
    type: "HypothesisCard",
    version: 1,
    props: { hypothesisId: stockId },
  },
};

const rejected = {
  PriceChart: {
    type: "PriceChart",
    version: 1,
    props: { symbol: "005930", overlays: ["MA5", "MA120"] },
  },
  OrderTicket: {
    type: "OrderTicket",
    version: 1,
    props: { symbol: "005930", side: "buy", qty: 1, priceType: "market" },
  },
  ConfirmPayment: {
    type: "ConfirmPayment",
    version: 1,
    props: { planId: "pro_monthly", amount: "1000" },
  },
};

let failed = false;

for (const [title, value] of Object.entries(samples)) {
  const validate = validators.get(title);
  if (!validate(value)) {
    console.error(`${title} sample failed`, validate.errors);
    failed = true;
  }
}

for (const [title, value] of Object.entries(rejected)) {
  const validate = validators.get(title);
  if (validate(value)) {
    console.error(`${title} invalid sample was accepted`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("samples ok");
