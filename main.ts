// jsonl-object-filter-v2
//
// Reads the single `.in` file the grader drops into `/input`, keeps every
// line that parses (RFC 8259) as a single JSON value whose top level is an
// object, and writes those lines byte-for-byte (plus one LF each) to
// `/output/<id>.out`. Everything else is dropped.
//
// Line rules:
//   - Lines are split on LF (0x0A) only. A CR (0x0D) is an in-line byte:
//     it is JSON whitespace, so a CRLF-terminated object line still passes
//     and the CR is preserved in the output.
//   - A final line without a trailing LF is judged like any other line.
//     A trailing LF does not create an extra empty line.
//   - Passing lines are emitted with their original bytes unchanged
//     (leading/trailing spaces, tabs and CR included) followed by one LF.
//   - When nothing passes, the output file is still created, empty.
//
// JSON whitespace is exactly space / tab / CR (LF is the line delimiter).
// NBSP, FF, VT, NUL and friends are not whitespace and make a line invalid,
// which is exactly how JSON.parse treats them, so JSON.parse is the
// authority for "is this line one well-formed JSON value".
//
// Depth: the input guarantees nesting depth <= 1000. JSON.parse was
// measured on Node 24 to handle depth 1000 (and far beyond, 10000) for
// both objects and arrays without a stack error, so no hand-rolled
// validator is needed; the same V8 parser ships in Node 22.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;
const CR = 0x0d;
const TAB = 0x09;
const SPACE = 0x20;
const OPEN_BRACE = 0x7b; // '{'
const LF_BUF = Buffer.from([LF]);

/**
 * True when `line` (raw bytes, no LF) is exactly one JSON value whose top
 * level is an object. The first non-whitespace byte must be '{' for an
 * object, which also lets us skip parsing huge non-object lines; the full
 * line is then validated by JSON.parse so trailing garbage, malformed
 * members, bad escapes, leading-zero numbers etc. are all rejected.
 */
function isObjectLine(line: Buffer): boolean {
  let i = 0;
  while (i < line.length) {
    const b = line[i];
    if (b === SPACE || b === TAB || b === CR) {
      i++;
    } else {
      break;
    }
  }
  if (i >= line.length || line[i] !== OPEN_BRACE) {
    return false;
  }
  let value: unknown;
  try {
    value = JSON.parse(line.toString("utf8"));
  } catch {
    return false;
  }
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Filter a whole input buffer. Returns the output bytes: each passing
 * line's original bytes followed by a single LF, in input order.
 */
function filterBuffer(input: Buffer): Buffer {
  if (input.length === 0) {
    return Buffer.alloc(0);
  }
  const out: Buffer[] = [];
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    if (input[i] === LF) {
      const line = input.subarray(start, i);
      if (isObjectLine(line)) {
        out.push(Buffer.from(line), LF_BUF);
      }
      start = i + 1;
    }
  }
  // Final line without a trailing LF. If the input ended with LF then
  // start === input.length and there is no extra line to judge.
  if (start < input.length) {
    const line = input.subarray(start);
    if (isObjectLine(line)) {
      out.push(Buffer.from(line), LF_BUF);
    }
  }
  return Buffer.concat(out);
}

/**
 * Grader mode (the default, no arguments): find the unique `.in` file in
 * `/input` and write `/output/<id>.out` with the same id, creating
 * `/output` if needed. The output file is written even when it is empty.
 *
 * Fallback mode (only when `/input` does not exist): read the file named
 * by argv[2] and write the filtered bytes to stdout. This exists for
 * local/manual runs and never triggers under the grader, where `/input`
 * is always present.
 */
function main(): void {
  const inputDir = "/input";
  const outputDir = "/output";

  if (existsSync(inputDir)) {
    const inFiles = readdirSync(inputDir)
      .filter((name) => name.endsWith(".in"))
      .sort();
    if (inFiles.length > 0) {
      const inName = inFiles[0];
      const id = inName.slice(0, -".in".length);
      const data = readFileSync(join(inputDir, inName));
      const result = filterBuffer(data);
      mkdirSync(outputDir, { recursive: true });
      writeFileSync(join(outputDir, `${id}.out`), result);
      return;
    }
    // /input exists but holds no .in file: nothing to do, exit cleanly.
    return;
  }

  const argPath = process.argv[2];
  if (argPath) {
    const data = readFileSync(argPath);
    process.stdout.write(filterBuffer(data));
  }
}

main();
