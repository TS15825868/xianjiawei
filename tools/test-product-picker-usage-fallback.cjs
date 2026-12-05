"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const read = path => fs.readFileSync(path, "utf8");
const master = JSON.parse(read("public-product-master.json"));
const source = read("site.js");
const timing = source.match(/const CURRENT_GAO_TIMING = ("[^"]+");/)?.[1];
const fallback = source.match(/const SAFE_DATA = Object\.freeze\((\{[\s\S]+?\n {2}\})\);/)?.[1];
assert.ok(timing && fallback, "could not locate the product fallback");
const safe = JSON.parse(vm.runInNewContext(`const VERSION = "test"; const CURRENT_GAO_TIMING = ${timing}; const SAFE_DATA = ${fallback}; JSON.stringify(SAFE_DATA);`));
for (const canonical of master.products) {
  const product = safe.products.find(item => item.id === canonical.id);
  assert.ok(product, canonical.id + " missing from fallback");
  assert.deepEqual(product.usage, canonical.usage, canonical.id + " fallback usage");
  if (product.usagePrimary) assert.equal(product.usagePrimary, canonical.usage[0], canonical.id + " primary usage");
  if (canonical.storage) assert.deepEqual(product.storage, canonical.storage, canonical.id + " fallback storage");
}
for (const [path, label] of Object.entries({
  "choose.html": "試喝僅限 30cc 玻璃罐｜看內容與運費 →",
  "product-guilu-drink-30cc.html": "看 30cc 試喝內容與運費",
  "product-guilu-drink-180cc.html": "試喝僅限 30cc 玻璃罐"
})) {
  assert.ok(read(path).includes(`href="trial.html">${label}</a>`), path + " trial CTA");
}
console.log("PASS storefront fallback follows product authority and trial links distinguish 30cc from 180cc");
