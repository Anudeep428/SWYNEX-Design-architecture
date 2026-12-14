/* The six validation cases. Inputs are small synthetic CSV strings; T01 uses the supplied practice data (data.js). */
(function (root) {
  "use strict";
  var H = "component,environment,requests,storage_gb,unit_cost\n";
  var CASES = [
    { id: "T01", name: "Normal input", input: function () { return typeof PRACTICE_CSV !== "undefined" ? PRACTICE_CSV : root.PRACTICE_CSV; }, code: 0,
      frag: "OK: 24 records validated", expected: "Exit 0; 24 records validated; 6 environment/component groups" },
    { id: "T02", name: "Missing or empty input", input: function () { return H; }, code: 2,
      frag: "empty input", expected: "Exit 2; clear 'empty input' error; no summary produced" },
    { id: "T03", name: "Constraint violation (production environment)", input: function () { return H + "storage,production,100,5,20\n"; }, code: 3,
      frag: "environment 'production' not in", expected: "Exit 3; rejected because 'production' is not an allowed sandbox environment" },
    { id: "T04", name: "Constraint violation (negative requests)", input: function () { return H + "storage,preview,-5,5,20\n"; }, code: 3,
      frag: "outside allowed range", expected: "Exit 3; requests=-5 rejected as outside 0..10000" },
    { id: "T05", name: "Missing value is not silently replaced", input: function () { return H + "storage,preview,,5,20\n"; }, code: 3,
      frag: "missing value for 'requests'", expected: "Exit 3; blank requests reported, not defaulted to 0" },
    { id: "T06", name: "Wrong header (field renamed)", input: function () { return "component,env,requests,storage_gb,unit_cost\nstorage,preview,1,1,1\n"; }, code: 3,
      frag: "header must be", expected: "Exit 3; header mismatch reported" }
  ];

  function runAll(V) {
    return CASES.map(function (c) {
      var res = V.validateText(c.input());
      var ok = res.code === c.code && res.message.indexOf(c.frag) >= 0;
      if (c.code === 0) ok = ok && res.summary.length === 6 &&
        res.summary.reduce(function (a, s) { return a + s.records; }, 0) === 24;
      else ok = ok && !res.summary;
      return { id: c.id, name: c.name, expected: c.expected,
               observed: "Exit " + res.code + "; " + res.message + (res.summary ? "; groups: " + res.summary.length : "; no summary produced"),
               pass: ok };
    });
  }
  var api = { CASES: CASES, runAll: runAll };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Cases = api;
})(typeof self !== "undefined" ? self : this);
