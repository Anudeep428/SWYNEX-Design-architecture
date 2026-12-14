# Task 01 - Design architecture (Demo web deployment, simulated)

**Deliverable:** test architecture diagram with **identity, network and storage boundaries**, sized from the supplied practice data, plus validation evidence.

> All data is **synthetic** (supplied `practice-data.csv`, "fictional practice value"). No real accounts, credentials, customer/student records or production systems were used.

## Result

![Architecture](output/architecture.png)

Files: `output/architecture.png` / `.svg` (diagram), `output/architecture.dot` (editable source).

| Boundary | What it controls | In the diagram |
|---|---|---|
| **Identity** | who may do what | Sandbox identity provider issuing short-lived tokens to three roles: `deployer` (write to preview only), `viewer` (read-only), `app-runtime` (service identity, least privilege per environment) |
| **Network** | what may talk to what | Preview: public subnet (HTTPS 443 entry only) -> private app subnet (no public IP) -> private data subnet (private endpoint, no internet route). Local: loopback (127.0.0.1) only |
| **Storage** | where data lives | Preview object store (private, encrypted at rest) and a local sandbox folder; **no direct path** between them |

## Input -> output workflow

```
input/practice-data.csv  --(src/validate_and_summarize.py)-->  output/summary_by_env_component.csv
 (original, unchanged)        validate, never repair rows        output/sizing.json
                                                                      |
                                              (src/make_diagram.py)   v
                                                          output/architecture.{dot,svg,png}
tests/run_tests.py  ->  output/validation.csv  +  evidence/test_log.txt
```

`input/` holds untouched copies of the supplied files (`practice-data.csv`, `data-dictionary.csv`, `mock-input.json`, `validation-template.csv`). `mock-input.json` was checked and contains the same 24 records as the CSV, so the CSV is the single source used.

### What the data says (and how it shaped the design)

24 records, 5 fields (`component, environment, requests, storage_gb, unit_cost`):

| environment | component | records | total requests | total storage_gb |
|---|---|---|---|---|
| local | compute | 6 | 32,464 | 33 |
| local | network | 1 | 2,177 | 9 |
| local | storage | 4 | 16,522 | 20 |
| preview | compute | 1 | 742 | 6 |
| preview | network | 6 | 27,522 | 45 |
| preview | storage | 6 | 32,330 | 51 |

Only two environments appear, `local` and `preview`, so the design has exactly those two and **no production environment**. Preview carries mostly network and storage load, so the diagram makes the network entry point and the private storage path the guarded parts. These numbers are printed on the diagram nodes, generated from the data, not typed by hand.

## Assumptions

1. Environments are limited to `local` and `preview` (the only values in the data). Anything else, e.g. `production`, is rejected.
2. Components are limited to `storage`, `network`, `compute`.
3. Allowed ranges wrap the observed data: `requests` 0-10,000 (observed 222-9,897); `storage_gb` 1-10 (observed 2-10); `unit_cost` 1-100 (observed 20-34). The ranges are my own choice, not given by the brief.
4. The data dictionary gives no units beyond "fictional practice value". `storage_gb` is read as gigabytes (from the name). `unit_cost` has no currency, so the derived `cost_index_synthetic = requests x unit_cost` is in unitless synthetic terms and is **only an assumption** for sizing comparison.
5. Identity-provider MFA, TLS and encryption at rest are design assumptions. Nothing was deployed or configured, so none of this was tested on real infrastructure.

## Decisions

- **Two environments, separated at every boundary.** Preview and local have separate networks and stores, and the diagram shows the direct path between them as blocked.
- **Private by default.** Only the HTTPS entry point sits in a public subnet. App and data tiers have no public IP and no internet route.
- **Roles over shared credentials.** Short-lived tokens and least-privilege roles (deployer / viewer / app-runtime) are drawn instead of any shared secret.
- **Reject, don't repair.** The validator stops on the first bad row, reports the line number, and writes no output. Missing values are never defaulted (per the Learning Guide).
- **Vendor-neutral diagram.** No cloud-vendor products are named, since the brief does not choose one.

## Validation (6 cases, results in `output/validation.csv`, raw log in `evidence/test_log.txt`)

| ID | Case | Expected | Observed | Result |
|---|---|---|---|---|
| T01 | Normal input | Exit 0, 24 records, 6 groups | Exit 0, 24 records validated, 2 output files | PASS |
| T02 | Empty input (header only) | Exit 2, "empty input", no outputs | Exit 2, error as expected, no outputs | PASS |
| T03 | Constraint violation (`production` environment) | Exit 3, rejected | Exit 3, `environment 'production' not in ['local','preview']` | PASS |
| T04 | Negative requests | Exit 3, rejected | Exit 3, `'requests'=-5 outside allowed range 0..10000` | PASS |
| T05 | Missing value | Exit 3, not defaulted | Exit 3, `missing value for 'requests'` | PASS |
| T06 | File not found | Exit 2 | Exit 2, `input file not found` | PASS |

Failed runs are also checked to have written **no** output files. The validation tests the data checker, not a live deployment.

## Reproduce

Requires Python 3 (standard library only) and Graphviz `dot`.

```
python3 src/validate_and_summarize.py input/practice-data.csv output
python3 src/make_diagram.py output/sizing.json output
python3 tests/run_tests.py
python3 src/make_webdata.py          # only if the input CSV changes
node tests/web_test.js              # optional: checks the web version
```

Then open `web/index.html`.

## Web version (HTML + CSS + JavaScript)

An interactive version of the same deliverable lives in `web/`. It needs no server, no build step and no internet: open `web/index.html` in a browser.

| File | Purpose |
|---|---|
| `web/index.html`, `web/style.css` | Page layout and styling |
| `web/app.js` | Interactive diagram (click a box for details, highlight a boundary), arrows, results table, CSV download |
| `web/validator.js` | JavaScript port of `src/validate_and_summarize.py` (same rules, same exit codes) |
| `web/cases.js` | The six validation cases |
| `web/data.js` | Generated from `input/practice-data.csv` by `src/make_webdata.py` (byte-for-byte copy) |

What it does: draws the three boundaries with the numbers from your data on each box, shows the sizing table computed in the browser, runs the six validation cases live (pass/fail computed from what the validator returned), lets you download the results as CSV, and lets you check your own CSV locally (nothing is uploaded).

Checks I ran on it:
- `node tests/web_test.js` -> JS output equals the Python output (6 groups identical), `web/data.js` equals the supplied CSV, and 6/6 cases pass.
- `python3 tests/web_browser_check.py` -> opens the page in headless Chrome, clicks through it, finds 9 connector arrows, 6/6 PASS rows and no console errors; screenshots are saved in `evidence/web_*.png`.

Difference from the Python tests: the browser cannot read a missing file from disk, so web case T06 is "wrong header (field renamed)" instead of the Python "file not found". The web CSV reader does not support quoted fields.

## Limitations

- This is a design and a data check, not a deployment: nothing was provisioned, scanned or load-tested.
- Security controls (MFA, TLS, encryption, subnet rules) are drawn as intended design, not verified.
- The dataset is small (24 synthetic records) and `unit_cost` has no defined unit, so the sizing numbers show relative load only, not real cost.
- Validation ranges are my assumptions (see Assumptions 3).
- The diagram is a single static view: no failover, monitoring or logging components, and no CI/CD path.
