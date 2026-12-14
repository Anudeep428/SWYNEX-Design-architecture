/* Browser/Node port of src/validate_and_summarize.py (same rules, same exit codes).
   0 = ok, 2 = empty input, 3 = constraint violation. Rows are rejected, never repaired. */
(function (root) {
  "use strict";
  var FIELDS = ["component", "environment", "requests", "storage_gb", "unit_cost"];
  var COMPONENTS = ["storage", "network", "compute"];
  var ENVIRONMENTS = ["local", "preview"]; // sandbox only: no production
  var LIMITS = { requests: [0, 10000], storage_gb: [1, 10], unit_cost: [1, 100] };

  function fail(code, message) { return { code: code, message: "ERROR[" + code + "]: " + message }; }

  function parseCSV(text) {
    var lines = String(text).split(/\r?\n/);
    while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
    return lines.map(function (l) { return l.split(","); });
  }

  function validateText(text) {
    var table = parseCSV(text);
    var header = table.length ? table[0].map(function (s) { return s.trim(); }) : [];
    if (header.join(",") !== FIELDS.join(","))
      return fail(3, "header must be " + JSON.stringify(FIELDS) + ", got " + JSON.stringify(header));
    var raw = table.slice(1);
    if (!raw.length) return fail(2, "input has a header but no data rows (empty input)");
    var rows = [];
    for (var i = 0; i < raw.length; i++) {
      var line = i + 2, r = {};
      FIELDS.forEach(function (f, k) { r[f] = raw[i][k] === undefined ? "" : raw[i][k].trim(); });
      for (var k = 0; k < FIELDS.length; k++)
        if (r[FIELDS[k]] === "") return fail(3, "line " + line + ": missing value for '" + FIELDS[k] + "'");
      if (COMPONENTS.indexOf(r.component) < 0)
        return fail(3, "line " + line + ": component '" + r.component + "' not in " + JSON.stringify(COMPONENTS));
      if (ENVIRONMENTS.indexOf(r.environment) < 0)
        return fail(3, "line " + line + ": environment '" + r.environment + "' not in " + JSON.stringify(ENVIRONMENTS));
      var row = { component: r.component, environment: r.environment };
      for (var f in LIMITS) {
        if (!/^[+-]?\d+$/.test(r[f])) return fail(3, "line " + line + ": '" + f + "' is not an integer: '" + r[f] + "'");
        var v = parseInt(r[f], 10), lim = LIMITS[f];
        if (v < lim[0] || v > lim[1])
          return fail(3, "line " + line + ": '" + f + "'=" + v + " outside allowed range " + lim[0] + ".." + lim[1]);
        row[f] = v;
      }
      rows.push(row);
    }
    return { code: 0, message: "OK: " + rows.length + " records validated", rows: rows, summary: summarise(rows) };
  }

  function summarise(rows) {
    var out = {};
    rows.forEach(function (r) {
      var k = r.environment + "|" + r.component;
      var s = out[k] || (out[k] = { environment: r.environment, component: r.component, records: 0, requests: 0, storage_gb: 0, cost_index: 0 });
      s.records++; s.requests += r.requests; s.storage_gb += r.storage_gb;
      s.cost_index += r.requests * r.unit_cost; // ASSUMPTION: synthetic units
    });
    return Object.keys(out).sort().map(function (k) { return out[k]; });
  }

  var api = { FIELDS: FIELDS, validateText: validateText, summarise: summarise };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Validator = api;
})(typeof self !== "undefined" ? self : this);
