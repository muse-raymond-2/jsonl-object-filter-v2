// Byte-precise tests for main.ts, run through its argv/stdout fallback
// (the grader path /input -> /output is exercised separately).
// Usage: node test/run-tests.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mainTs = join(here, "..", "main.ts");
const dir = mkdtempSync(join(tmpdir(), "jsonl-filter-test-"));
const inPath = join(dir, "case.in");

const B = (s) => Buffer.from(s, "utf8");

// [name, input, expectedOutput]
const cases = [
  ["empty file", B(""), B("")],
  ["only LF", B("\n"), B("")],
  ["blank and whitespace lines", B("\n   \n\t\r\n"), B("")],
  ["empty object", B("{}\n"), B("{}\n")],
  ["simple object", B('{"a":1}\n'), B('{"a":1}\n')],
  ["no trailing LF, object", B('{"a":1}'), B('{"a":1}\n')],
  ["no trailing LF, non-object", B("[1,2]"), B("")],
  ["array dropped", B("[1,2,3]\n"), B("")],
  ["object inside array dropped", B('[{"a":1}]\n'), B("")],
  ["string dropped", B('"hello"\n'), B("")],
  ["number dropped", B("42\n-0.5e+10\n"), B("")],
  ["booleans and null dropped", B("true\nfalse\nnull\n"), B("")],
  ["malformed: trailing comma", B('{"a":1,}\n'), B("")],
  ["malformed: single quotes", B("{'a':1}\n"), B("")],
  ["malformed: unquoted key", B("{a:1}\n"), B("")],
  ["malformed: missing value", B('{"a":}\n'), B("")],
  ["malformed: truncated", B('{"a":1\n'), B("")],
  ["malformed: trailing garbage", B('{"a":1} x\n'), B("")],
  ["two values on one line", B('{"a":1} {"b":2}\n'), B("")],
  ["leading zeros invalid", B('{"a":01}\n'), B("")],
  ["plus number invalid", B('{"a":+1}\n'), B("")],
  ["bare fraction invalid", B('{"a":.5}\n'), B("")],
  ["NaN / Infinity invalid", B('{"a":NaN}\n{"a":Infinity}\n'), B("")],
  ["huge exponent is valid grammar", B('{"a":1e999}\n'), B('{"a":1e999}\n')],
  ["CRLF object kept, CR preserved", B('{"a":1}\r\n'), B('{"a":1}\r\n')],
  ["CRLF non-object dropped", B("[1]\r\n"), B("")],
  ["CR before object (JSON ws)", B('\r{"a":1}\n'), B('\r{"a":1}\n')],
  ["leading/trailing spaces preserved", B('   {"a":1}  \t \n'), B('   {"a":1}  \t \n')],
  ["tab indentation preserved", B('\t{"a":1}\t\n'), B('\t{"a":1}\t\n')],
  ["duplicate keys pass", B('{"a":1,"a":2}\n'), B('{"a":1,"a":2}\n')],
  ["__proto__ key passes", B('{"__proto__":{"x":1}}\n'), B('{"__proto__":{"x":1}}\n')],
  ["nested object/array mix", B('{"a":[1,{"b":2},null],"c":{}}\n'), B('{"a":[1,{"b":2},null],"c":{}}\n')],
  ["unicode content", B('{"名":"值🎉","emoji":"🚀"}\n'), B('{"名":"值🎉","emoji":"🚀"}\n')],
  ["unicode escapes", B('{"a":"\\u4e2d\\ud83d\\ude80"}\n'), B('{"a":"\\u4e2d\\ud83d\\ude80"}\n')],
  ["lone surrogate escape is valid grammar", B('{"a":"\\ud800"}\n'), B('{"a":"\\ud800"}\n')],
  ["escaped control chars in string", B('{"a":"x\\ny\\t\\u0000z"}\n'), B('{"a":"x\\ny\\t\\u0000z"}\n')],
  ["raw tab inside string invalid", B('{"a":"x\ty"}\n'), B("")],
  ["NBSP is not whitespace", B(' {"a":1}\n{"a":1} \n'), B("")],
  ["FF / VT are not whitespace", B('\f{"a":1}\n\v{"a":1}\n'), B("")],
  ["NUL byte invalid", Buffer.concat([B('{"a":1}'), Buffer.from([0]), B("\n")]), B("")],
  [
    "mixed file keeps order, drops the rest",
    B('{"n":1}\n[1]\nnot json\n{"n":2}\n\n"str"\n{"n":3}'),
    B('{"n":1}\n{"n":2}\n{"n":3}\n'),
  ],
  [
    "deep nesting 1000 (object)",
    B('{"a":'.repeat(1000) + "1" + "}".repeat(1000) + "\n"),
    B('{"a":'.repeat(1000) + "1" + "}".repeat(1000) + "\n"),
  ],
  [
    "deep nesting 999 arrays inside object",
    B('{"a":' + "[".repeat(999) + "1" + "]".repeat(999) + "}\n"),
    B('{"a":' + "[".repeat(999) + "1" + "]".repeat(999) + "}\n"),
  ],
  [
    "deep malformed at depth 1000 dropped",
    B('{"a":'.repeat(1000) + "1" + "}".repeat(999) + "\n"),
    B(""),
  ],
  [
    "long line ~1,000,000 bytes",
    B('{"s":"' + "x".repeat(999_980) + '"}\n'),
    B('{"s":"' + "x".repeat(999_980) + '"}\n'),
  ],
  [
    "many lines (100k, half pass)",
    B('{"i":1}\n[0]\n'.repeat(50_000)),
    B('{"i":1}\n'.repeat(50_000)),
  ],
];

let passed = 0;
const failures = [];
for (const [name, input, expected] of cases) {
  writeFileSync(inPath, input);
  let actual;
  try {
    actual = execFileSync("node", [mainTs, inPath], { maxBuffer: 64 * 1024 * 1024 });
  } catch (err) {
    failures.push(`${name}: process failed: ${err.message}`);
    continue;
  }
  if (actual.equals(expected)) {
    passed++;
  } else {
    failures.push(
      `${name}: expected ${expected.length} bytes ${JSON.stringify(expected.subarray(0, 80).toString())}, ` +
        `got ${actual.length} bytes ${JSON.stringify(actual.subarray(0, 80).toString())}`
    );
  }
}

console.log(`${passed}/${cases.length} cases passed`);
for (const f of failures) console.log("FAIL:", f);
process.exit(failures.length === 0 ? 0 : 1);
