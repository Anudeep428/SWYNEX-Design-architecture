#!/usr/bin/env python3
"""Validate practice-data.csv and summarise it per (environment, component).

Usage: validate_and_summarize.py INPUT_CSV OUTPUT_DIR

Exit codes: 0 = ok, 2 = input empty/missing, 3 = constraint violation.
Rows are never repaired or defaulted: the first problem found is reported and
the run stops without writing outputs.
"""
import csv
import json
import os
import sys

FIELDS = ["component", "environment", "requests", "storage_gb", "unit_cost"]

# Documented constraints (see README "Assumptions"). Ranges are chosen to wrap
# the observed synthetic data (requests 222-9897, storage 2-10, cost 20-34).
COMPONENTS = {"storage", "network", "compute"}
ENVIRONMENTS = {"local", "preview"}   # sandbox only: no production environment
LIMITS = {
    "requests": (0, 10000),
    "storage_gb": (1, 10),
    "unit_cost": (1, 100),
}


class InputError(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def load(path):
    if not os.path.isfile(path):
        raise InputError(2, f"input file not found: {path}")
    with open(path, newline="") as fh:
        reader = csv.DictReader(fh)
        header = reader.fieldnames or []
        if header != FIELDS:
            raise InputError(3, f"header must be {FIELDS}, got {header}")
        rows = list(reader)
    if not rows:
        raise InputError(2, "input has a header but no data rows (empty input)")
    return rows


def validate(rows):
    clean = []
    for n, r in enumerate(rows, start=2):  # line 1 is the header
        for f in FIELDS:
            if r.get(f) is None or str(r[f]).strip() == "":
                raise InputError(3, f"line {n}: missing value for '{f}'")
        if r["component"] not in COMPONENTS:
            raise InputError(3, f"line {n}: component '{r['component']}' not in {sorted(COMPONENTS)}")
        if r["environment"] not in ENVIRONMENTS:
            raise InputError(3, f"line {n}: environment '{r['environment']}' not in {sorted(ENVIRONMENTS)}")
        row = {"component": r["component"], "environment": r["environment"]}
        for f, (lo, hi) in LIMITS.items():
            try:
                v = int(r[f])
            except ValueError:
                raise InputError(3, f"line {n}: '{f}' is not an integer: {r[f]!r}")
            if not lo <= v <= hi:
                raise InputError(3, f"line {n}: '{f}'={v} outside allowed range {lo}..{hi}")
            row[f] = v
        clean.append(row)
    return clean


def summarise(rows):
    out = {}
    for r in rows:
        k = (r["environment"], r["component"])
        s = out.setdefault(k, {"records": 0, "requests": 0, "storage_gb": 0, "cost_index": 0})
        s["records"] += 1
        s["requests"] += r["requests"]
        s["storage_gb"] += r["storage_gb"]
        # ASSUMPTION: cost_index = requests * unit_cost, in synthetic units.
        s["cost_index"] += r["requests"] * r["unit_cost"]
    return out


def main(argv):
    if len(argv) != 3:
        print(__doc__)
        return 64
    src, outdir = argv[1], argv[2]
    try:
        rows = validate(load(src))
    except InputError as e:
        print(f"ERROR[{e.code}]: {e}")
        return e.code
    summ = summarise(rows)
    os.makedirs(outdir, exist_ok=True)
    with open(os.path.join(outdir, "summary_by_env_component.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["environment", "component", "records", "total_requests", "total_storage_gb", "cost_index_synthetic"])
        for (env, comp), s in sorted(summ.items()):
            w.writerow([env, comp, s["records"], s["requests"], s["storage_gb"], s["cost_index"]])
    sizing = {
        "records": len(rows),
        "by_environment": {},
    }
    for (env, comp), s in summ.items():
        sizing["by_environment"].setdefault(env, {})[comp] = s
    with open(os.path.join(outdir, "sizing.json"), "w") as fh:
        json.dump(sizing, fh, indent=2, sort_keys=True)
    print(f"OK: {len(rows)} records validated; wrote summary_by_env_component.csv and sizing.json to {outdir}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
