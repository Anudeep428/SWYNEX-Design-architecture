#!/usr/bin/env python3
"""Generate the test-architecture diagram from output/sizing.json.

Usage: make_diagram.py SIZING_JSON OUTPUT_DIR
Writes architecture.dot, architecture.svg, architecture.png (needs Graphviz `dot`).
All numbers on the diagram come from the validated practice data.
"""
import json
import os
import subprocess
import sys


def stat(sizing, env, comp):
    s = sizing["by_environment"].get(env, {}).get(comp)
    if not s:
        return "no records"
    return f'{s["records"]} rec | {s["requests"]:,} req | {s["storage_gb"]} GB'


def build_dot(sz):
    n = sz["records"]
    return f'''digraph architecture {{
  graph [rankdir=LR, fontname="Helvetica", fontsize=20, labelloc=t, pad=0.4, nodesep=0.5, ranksep=1.0, compound=true,
         label="Demo web deployment (simulated) - TEST architecture: identity, network and storage boundaries\\nSynthetic practice data only ({n} records). No real accounts, credentials or production systems."];
  node  [shape=box, style="rounded,filled", fillcolor="#FFFFFF", fontname="Helvetica", fontsize=12, margin="0.15,0.1"];
  edge  [fontname="Helvetica", fontsize=10];

  user [label="Reviewer / developer\\n(synthetic user)", shape=oval, fillcolor="#F1EFE8"];

  subgraph cluster_identity {{
    label="IDENTITY BOUNDARY  (who may do what)"; style="rounded,dashed"; color="#534AB7"; fontcolor="#534AB7"; penwidth=2; bgcolor="#EEEDFE";
    idp   [label="Sandbox identity provider\\n(sign-in + short-lived tokens)\\nMFA assumed"];
    r_dep [label="role: deployer\\nwrite to preview only"];
    r_view[label="role: viewer\\nread-only, both envs"];
    r_run [label="role: app-runtime\\n(service identity)\\nleast privilege per env"];
    idp -> r_dep; idp -> r_view; idp -> r_run;
  }}

  subgraph cluster_net {{
    label="NETWORK BOUNDARY  (what may talk to what)"; style="rounded,dashed"; color="#0F6E56"; fontcolor="#0F6E56"; penwidth=2; bgcolor="#E1F5EE";

    subgraph cluster_preview {{
      label="PREVIEW environment  (private virtual network)"; style="rounded"; color="#1D9E75"; fontcolor="#085041"; bgcolor="#F4FBF8";
      subgraph cluster_pub {{
        label="public subnet"; style="rounded,dotted"; color="#5DCAA5"; bgcolor="#FFFFFF";
        edge_lb [label="HTTPS entry point\\nTLS, port 443 only\\nnetwork: {stat(sz, "preview", "network")}"];
      }}
      subgraph cluster_app {{
        label="private app subnet"; style="rounded,dotted"; color="#5DCAA5"; bgcolor="#FFFFFF";
        p_app [label="Web app (compute)\\nno public IP\\ncompute: {stat(sz, "preview", "compute")}"];
      }}
      subgraph cluster_data {{
        label="private data subnet"; style="rounded,dotted"; color="#5DCAA5"; bgcolor="#FFFFFF";
        p_pe [label="Private endpoint\\n(no internet route)"];
      }}
    }}

    subgraph cluster_local {{
      label="LOCAL environment  (developer machine, loopback only)"; style="rounded"; color="#1D9E75"; fontcolor="#085041"; bgcolor="#F4FBF8";
      l_app [label="Web app (compute)\\nbound to 127.0.0.1\\ncompute: {stat(sz, "local", "compute")}"];
      l_net [label="Local proxy / network\\nnetwork: {stat(sz, "local", "network")}"];
    }}
  }}

  subgraph cluster_storage {{
    label="STORAGE BOUNDARY  (where data lives)"; style="rounded,dashed"; color="#854F0B"; fontcolor="#854F0B"; penwidth=2; bgcolor="#FAEEDA";
    p_store [label="Preview object store\\nprivate, encrypted at rest\\nstorage: {stat(sz, "preview", "storage")}"];
    l_store [label="Local sandbox folder\\nsynthetic data only\\nstorage: {stat(sz, "local", "storage")}"];
  }}

  user -> idp [label="1. sign in"];
  user -> edge_lb [label="2. HTTPS 443", color="#0F6E56"];
  edge_lb -> p_app [label="3. internal only", color="#0F6E56"];
  p_app -> p_pe [label="4. private link", color="#0F6E56"];
  p_pe -> p_store [label="5. read/write", color="#854F0B"];
  r_run -> p_app [style=dashed, color="#534AB7"];
  r_dep -> p_app [label="deploys", style=dashed, color="#534AB7"];
  r_view -> p_store [label="read-only", style=dashed, color="#534AB7"];
  user -> l_net [label="localhost", color="#0F6E56"];
  l_net -> l_app [color="#0F6E56"];
  l_app -> l_store [label="file I/O", color="#854F0B"];
  p_store -> l_store [label="NO direct path\\n(blocked)", style=dotted, color="#A32D2D", fontcolor="#A32D2D", arrowhead=tee];
}}
'''


def main(argv):
    if len(argv) != 3:
        print(__doc__)
        return 64
    with open(argv[1]) as fh:
        sz = json.load(fh)
    out = argv[2]
    os.makedirs(out, exist_ok=True)
    dot = os.path.join(out, "architecture.dot")
    with open(dot, "w") as fh:
        fh.write(build_dot(sz))
    for fmt in ("svg", "png"):
        extra = ["-Gdpi=150"] if fmt == "png" else []
        subprocess.run(["dot", f"-T{fmt}", *extra, dot, "-o", os.path.join(out, f"architecture.{fmt}")], check=True)
    print(f"OK: wrote architecture.dot/.svg/.png to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
