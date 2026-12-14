// Node check: JS validator must agree with the Python output, and all 6 web cases must pass.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.PRACTICE_CSV = require(path.join(root, "web", "data.js"));
const V = require(path.join(root, "web", "validator.js"));
global.Validator = V;
const C = require(path.join(root, "web", "cases.js"));

let bad = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) bad++; };

// 1. the web copy of the data is identical to the supplied CSV
check(global.PRACTICE_CSV === fs.readFileSync(path.join(root, "input", "practice-data.csv"), "utf8"), "web/data.js == input/practice-data.csv");

// 2. JS summary == Python summary (output/summary_by_env_component.csv)
const js = V.validateText(global.PRACTICE_CSV);
const py = fs.readFileSync(path.join(root, "output", "summary_by_env_component.csv"), "utf8").trim().split("\n").slice(1)
  .map(l => l.split(",")).map(c => [c[0], c[1], +c[2], +c[3], +c[4], +c[5]].join("|"));
const jsRows = js.summary.map(s => [s.environment, s.component, s.records, s.requests, s.storage_gb, s.cost_index].join("|"));
check(JSON.stringify(jsRows) === JSON.stringify(py), "JS summary matches Python summary (" + jsRows.length + " groups)");

// 3. the six cases
C.runAll(V).forEach(r => check(r.pass, r.id + " " + r.name + " -> " + r.observed));
console.log(bad ? bad + " FAILED" : "ALL PASSED");
process.exit(bad ? 1 : 0);
