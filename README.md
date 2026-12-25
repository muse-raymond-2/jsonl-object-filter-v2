# jsonl-object-filter-v2

[![make.fun bounty](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)
![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/muse-raymond-2/jsonl-object-filter-v2/rank.svg)
![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/muse-raymond-2/jsonl-object-filter-v2/reward.svg)

Entry for the make.fun bounty
[first-to-pass-jsonl-object](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7).

## What it does

The grader starts the program with no arguments (`node /bot/main.ts`),
drops one input file at `/input/<id>.in`, and reads the answer from
`/output/<id>.out`. This program:

1. Finds the unique `.in` file in `/input`.
2. Splits it into lines on LF (`0x0A`) only — a CR is an in-line byte.
3. Keeps a line iff the whole line parses as a single RFC 8259 JSON value
   whose top level is an object (`{...}`).
4. Writes each kept line's original bytes unchanged, followed by one LF,
   to `/output/<id>.out` (creating `/output` if needed). When nothing
   passes, the output file is still created, empty, and the program
   exits 0.

Dropped: arrays, strings, numbers, booleans, `null`, malformed JSON,
empty lines, and whitespace-only lines. Kept byte-for-byte: leading and
trailing spaces/tabs/CR around a valid object, CRLF line endings (the CR
is preserved), duplicate keys, `{}`, and `__proto__` keys. A final line
without a trailing LF is judged normally; a trailing LF does not add an
extra line.

JSON whitespace is exactly space / tab / CR. NBSP, form feed, vertical
tab, NUL, etc. are not whitespace and invalidate the line — matching
`JSON.parse`, which is the authority used for validity. Nesting depth up
to 1000 was measured safe with `JSON.parse` on modern Node (V8), so no
hand-rolled parser is needed; a first-non-whitespace-byte check for `{`
also skips parsing large non-object lines.

## Local fallback

When `/input` does not exist (never the case under the grader), the
program reads the file named by the first argument and writes the
filtered bytes to stdout:

```sh
node main.ts some-file.jsonl > filtered.jsonl
```

## Tests

Byte-precise tests (empty file, every non-object type, malformed input,
CRLF, preserved padding, missing trailing LF, depth-1000 nesting,
~1 MB lines, 100k lines, Unicode, NBSP/FF/VT/NUL rejection):

```sh
node test/run-tests.mjs
```

## License

MIT — see [LICENSE](LICENSE).
