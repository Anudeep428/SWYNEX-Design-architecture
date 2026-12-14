#!/usr/bin/env python3
"""Run validation cases against src/validate_and_summarize.py and write
output/validation.csv + evidence/test_log.txt from REAL observed results."""
import csv, os, subprocess, sys, tempfile, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(ROOT, "src", "validate_and_summarize.py")
FX = os.path.join(ROOT, "tests", "fixtures")

# id, case, input, expected exit, expected text fragment, expected description
CASES = [
 ("T01", "Normal input", os.path.join(ROOT, "input", "practice-data.csv"), 0, "OK: 24 records validated",
  "Exit 0; 24 records validated; 6 environment/component groups written"),
 ("T02", "Missing or empty input", os.path.join(FX, "empty_header_only.csv"), 2, "empty input",
  "Exit 2; clear 'empty input' error; no output files written"),
 ("T03", "Constraint violation", os.path.join(FX, "violation_production_env.csv"), 3, "environment 'production' not in",
  "Exit 3; rejected because 'production' is not an allowed (sandbox) environment"),
 ("T04", "Constraint violation: negative requests", os.path.join(FX, "violation_negative_requests.csv"), 3, "outside allowed range",
  "Exit 3; requests=-5 rejected as outside 0..10000"),
 ("T05", "Missing value is not silently replaced", os.path.join(FX, "missing_value.csv"), 3, "missing value for 'requests'",
  "Exit 3; blank requests reported, not defaulted to 0"),
 ("T06", "Input file does not exist", os.path.join(FX, "does_not_exist.csv"), 2, "input file not found",
  "Exit 2; 'input file not found' error"),
]

log, rows = [], []
for tid, case, path, exp_code, exp_frag, exp_desc in CASES:
    out = tempfile.mkdtemp()
    p = subprocess.run([sys.executable, SCRIPT, path, out], capture_output=True, text=True)
    stdout = p.stdout.strip()
    files = sorted(os.listdir(out))
    ok = p.returncode == exp_code and exp_frag in stdout
    if exp_code != 0:
        ok = ok and files == []          # failed runs must not write outputs
    else:
        s = list(csv.DictReader(open(os.path.join(out, "summary_by_env_component.csv"))))
        ok = ok and len(s) == 6 and sum(int(r["records"]) for r in s) == 24
    observed = f"Exit {p.returncode}; {stdout}; output files: {files or 'none'}"
    rows.append([tid, case, exp_desc, observed, "PASS" if ok else "FAIL", f"evidence/test_log.txt#{tid}"])
    log.append(f"[{tid}] {case}\n  input   : {os.path.relpath(path, ROOT)}\n  command : validate_and_summarize.py <input> <tmpdir>\n"
               f"  exit    : {p.returncode}\n  stdout  : {stdout}\n  outputs : {files or 'none'}\n  result  : {'PASS' if ok else 'FAIL'}\n")

os.makedirs(os.path.join(ROOT, "evidence"), exist_ok=True)
with open(os.path.join(ROOT, "evidence", "test_log.txt"), "w") as fh:
    fh.write("Validation run (synthetic data only)\n\n" + "\n".join(log))
with open(os.path.join(ROOT, "output", "validation.csv"), "w", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["test_id", "test_case", "expected", "observed", "pass_fail", "evidence"])
    w.writerows(rows)
print("\n".join(log))
print("PASSED" if all(r[4] == "PASS" for r in rows) else "SOME FAILED")
