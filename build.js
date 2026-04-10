// build.js
// Reads sites.json and generates rules.json for the Chrome extension.
//
// Usage:
//   node build.js
//
// After running, refresh the extension at chrome://extensions

const fs = require("fs");
const path = require("path");

const sitesPath = path.join(__dirname, "sites.json");
const rulesPath = path.join(__dirname, "rules.json");

// --- Read sites.json ---
const { redirect_to, blocked } = JSON.parse(fs.readFileSync(sitesPath, "utf8"));

if (!redirect_to) {
  console.error("❌  Missing 'redirect_to' in sites.json");
  process.exit(1);
}

if (!blocked || blocked.length === 0) {
  console.error("❌  No sites listed under 'blocked' in sites.json");
  process.exit(1);
}

// --- Build rules array ---
const rules = blocked.map((domain, index) => ({
  id: index + 1,
  priority: 1,
  action: {
    type: "redirect",
    redirect: { url: redirect_to }
  },
  condition: {
    urlFilter: `||${domain}^`,
    resourceTypes: ["main_frame"]
  }
}));

// --- Write rules.json ---
fs.writeFileSync(rulesPath, JSON.stringify(rules, null, 2));

console.log(`✅  rules.json generated with ${rules.length} site(s):`);
blocked.forEach((site, i) => console.log(`   ${i + 1}. ${site}`));
console.log(`\n   All redirect to: ${redirect_to}`);
console.log("\n👉  Now go to chrome://extensions and click refresh on Interrupt.");
