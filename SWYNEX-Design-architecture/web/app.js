(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n) { return n.toLocaleString("en-US"); };

  /* ---- data: validate the supplied practice CSV with the same rules as the Python script ---- */
  var data = Validator.validateText(PRACTICE_CSV);
  if (data.code !== 0) { document.body.insertAdjacentHTML("afterbegin", "<p class='fail'>" + data.message + "</p>"); return; }
  var byKey = {};
  data.summary.forEach(function (s) { byKey[s.environment + "|" + s.component] = s; });

  $$("[data-stat]").forEach(function (el) {
    var s = byKey[el.getAttribute("data-stat")];
    el.textContent = s ? s.records + " rec · " + fmt(s.requests) + " req · " + s.storage_gb + " GB" : "no records";
  });
  var tb = $("#summary tbody");
  data.summary.forEach(function (s) {
    var tr = document.createElement("tr");
    [s.environment, s.component, s.records, fmt(s.requests), s.storage_gb, fmt(s.cost_index)].forEach(function (v, i) {
      var td = document.createElement("td"); td.textContent = v; if (i > 1) td.className = "num"; tr.appendChild(td);
    });
    tb.appendChild(tr);
  });

  /* ---- node details ---- */
  var D = {
    user: ["Identity", "A synthetic reviewer/developer. Must sign in before reaching anything except the public HTTPS entry point."],
    idp: ["Identity", "Issues short-lived tokens and maps users to roles. MFA is a design assumption; nothing real is configured."],
    r_view: ["Identity", "Read-only access to both environments' data. Cannot write or deploy."],
    r_dep: ["Identity", "May deploy and write to the preview environment only. No access to local."],
    r_run: ["Identity", "Service identity the web app runs as. Least privilege per environment: it can reach only its own storage."],
    edge_lb: ["Network", "Only public-facing component. Accepts TLS on port 443 only and forwards internally."],
    p_app: ["Network", "Preview web app in a private subnet. Has no public IP; reachable only from the entry point."],
    p_pe: ["Network", "Private endpoint to storage. There is no route from this subnet to the internet."],
    l_net: ["Network", "Local development proxy, bound to loopback so nothing outside the machine can connect."],
    l_app: ["Network", "Local web app bound to 127.0.0.1. Works on synthetic data only."],
    p_store: ["Storage", "Private, encrypted-at-rest object store for preview. Reached only through the private endpoint."],
    l_store: ["Storage", "A local sandbox folder holding synthetic data. There is no direct path to the preview store (blocked)."]
  };
  var detail = $("#detail");
  function select(id) {
    $$(".node").forEach(function (n) { n.classList.toggle("sel", n.id === id); });
    var el = document.getElementById(id), d = D[id], stat = $("b", el);
    detail.innerHTML = "<strong></strong><p></p><p></p>";
    detail.children[0].textContent = el.firstChild.textContent.trim() + " — " + d[0] + " boundary";
    detail.children[1].textContent = d[1];
    detail.children[2].textContent = stat ? "From the data: " + stat.textContent : "";
  }
  $$(".node").forEach(function (n) {
    n.tabIndex = 0; n.setAttribute("role", "button");
    n.addEventListener("click", function () { select(n.id); });
    n.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(n.id); } });
  });

  /* ---- boundary highlight ---- */
  var diagram = $("#diagram");
  $$(".chip").forEach(function (c) {
    c.addEventListener("click", function () {
      $$(".chip").forEach(function (x) { x.classList.toggle("active", x === c); });
      var f = c.getAttribute("data-focus");
      diagram.classList.toggle("focus", f !== "all");
      $$(".zone").forEach(function (z) { z.classList.toggle("on", z.getAttribute("data-zone") === f); });
    });
  });

  /* ---- connector arrows (SVG drawn between boxes) ---- */
  var EDGES = [
    ["user", "idp", "1. sign in", "#534AB7"],
    ["user", "edge_lb", "2. HTTPS 443", "#0F6E56"], ["edge_lb", "p_app", "3. internal", "#0F6E56"],
    ["p_app", "p_pe", "4. private", "#0F6E56"], ["p_pe", "p_store", "5. read/write", "#854F0B"],
    ["user", "l_net", "localhost", "#0F6E56"], ["l_net", "l_app", "", "#0F6E56"], ["l_app", "l_store", "file I/O", "#854F0B"],
    ["p_store", "l_store", "NO direct path", "#A32D2D", "block"]
  ];
  var NS = "http://www.w3.org/2000/svg";
  function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function rel(id) {
    var r = document.getElementById(id).getBoundingClientRect(), o = diagram.getBoundingClientRect();
    return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, cx: (r.left + r.right) / 2 - o.left, cy: (r.top + r.bottom) / 2 - o.top };
  }
  function drawEdges() {
    var svg = $("#edges"); svg.innerHTML = "";
    if (getComputedStyle(svg).display === "none") return;
    var defs = mk("defs", {});
    ["#534AB7", "#0F6E56", "#854F0B", "#A32D2D"].forEach(function (c) {
      var m = mk("marker", { id: "a" + c.slice(1), viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
      m.appendChild(mk("path", { d: "M0,0 L10,5 L0,10 z", fill: c })); defs.appendChild(m);
    });
    svg.appendChild(defs);
    EDGES.forEach(function (e) {
      var a = rel(e[0]), b = rel(e[1]), x1, y1, x2, y2, c1x, c1y, c2x, c2y;
      if (b.l > a.r - 4) { x1 = a.r; y1 = a.cy; x2 = b.l; y2 = b.cy; var dx = Math.max(30, (x2 - x1) / 2); c1x = x1 + dx; c1y = y1; c2x = x2 - dx; c2y = y2; }
      else if (b.t >= a.b - 4) { x1 = a.cx; y1 = a.b; x2 = b.cx; y2 = b.t; var dy = Math.max(20, (y2 - y1) / 2); c1x = x1; c1y = y1 + dy; c2x = x2; c2y = y2 - dy; }
      else { x1 = a.cx; y1 = a.t; x2 = b.cx; y2 = b.b; var dy2 = Math.max(20, (y1 - y2) / 2); c1x = x1; c1y = y1 - dy2; c2x = x2; c2y = y2 + dy2; }
      var p = mk("path", { d: "M" + x1 + "," + y1 + " C" + c1x + "," + c1y + " " + c2x + "," + c2y + " " + x2 + "," + y2, fill: "none", stroke: e[3], "stroke-width": 1.6,
        "marker-end": "url(#a" + e[3].slice(1) + ")" });
      if (e[4] === "dash") p.setAttribute("stroke-dasharray", "6 4");
      if (e[4] === "block") { p.setAttribute("stroke-dasharray", "2 4"); p.setAttribute("marker-end", "url(#a" + e[3].slice(1) + ")"); }
      svg.appendChild(p);
      if (e[2]) {
        var mx = (x1 + 3 * c1x + 3 * c2x + x2) / 8, my = (y1 + 3 * c1y + 3 * c2y + y2) / 8;
        var t = mk("text", { x: mx, y: my - 4, "text-anchor": "middle", class: "edge-label", fill: e[3] }); t.textContent = e[2]; svg.appendChild(t);
      }
    });
  }
  window.addEventListener("resize", drawEdges);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawEdges);
  drawEdges();

  /* ---- validation cases ---- */
  var results = [];
  function esc(v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  $("#run").addEventListener("click", function () {
    results = Cases.runAll(Validator);
    var body = $("#results tbody"); body.innerHTML = "";
    results.forEach(function (r) {
      var tr = document.createElement("tr");
      [r.id, r.name, r.expected, r.observed].forEach(function (v) { var td = document.createElement("td"); td.textContent = v; tr.appendChild(td); });
      var td = document.createElement("td"); td.textContent = r.pass ? "PASS" : "FAIL"; td.className = r.pass ? "pass" : "fail"; tr.appendChild(td);
      body.appendChild(tr);
    });
    var n = results.filter(function (r) { return r.pass; }).length;
    $("#score").textContent = n + " / " + results.length + " passed";
    $("#download").disabled = false;
  });
  $("#download").addEventListener("click", function () {
    var lines = [["test_id", "test_case", "expected", "observed", "pass_fail", "evidence"].join(",")];
    results.forEach(function (r) { lines.push([r.id, r.name, r.expected, r.observed, r.pass ? "PASS" : "FAIL", "web/cases.js#" + r.id].map(esc).join(",")); });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
    a.download = "validation-web.csv"; a.click(); URL.revokeObjectURL(a.href);
  });

  /* ---- check a user-chosen CSV locally ---- */
  $("#file").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var r = Validator.validateText(rd.result), out = f.name + "\n" + r.message;
      if (r.summary) out += "\n\n" + r.summary.map(function (s) { return s.environment + " / " + s.component + ": " + s.records + " rec, " + fmt(s.requests) + " req, " + s.storage_gb + " GB"; }).join("\n");
      $("#custom").textContent = out;
    };
    rd.readAsText(f);
  });
})();
