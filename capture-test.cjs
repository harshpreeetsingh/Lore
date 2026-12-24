const assert = require("node:assert/strict");
const { background } = require("./extension/manifest.json");
const opened = [];
let capture;
global.chrome = {
  action: { onClicked: { addListener(fn) { capture = fn; } } },
  tabs: { create(tab) { opened.push(new URL(tab.url)); } },
};
require("./extension/" + background.service_worker);
for (const url of ["file:///private/document", "chrome://settings", "about:blank"]) {
  capture({ url, title: "Private" });
}
assert.equal(opened.length, 0);
const tab = { url: "https://example.org/?a=1&b=2#part", title: "A & B + ਪੰਜਾਬ" };
capture(tab);
assert.equal(opened.length, 1);
const [target] = opened;
assert.equal(target.origin, "http://127.0.0.1:7421");
assert.equal(target.search, "");
assert.deepEqual(Object.fromEntries(new URLSearchParams(target.hash.slice(1))), tab);
