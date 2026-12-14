#!/usr/bin/env python3
"""Regenerate web/data.js from input/practice-data.csv (run from the project root)."""
import json
csv = open('input/practice-data.csv', newline='').read()  # newline='' keeps the file's CRLF bytes exactly
open('web/data.js', 'w').write('/* GENERATED from input/practice-data.csv by src/make_webdata.py. Synthetic data. */\n'
    'var PRACTICE_CSV = ' + json.dumps(csv) + ';\n'
    'if (typeof module !== "undefined") module.exports = PRACTICE_CSV;\n')
print("OK: wrote web/data.js")
