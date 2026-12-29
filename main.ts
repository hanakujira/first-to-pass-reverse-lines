// Reverse the lines of every UTF-8 text file in the input directory.
//
// Interface:
//   input dir : process.env.MAKEFUN_INPUT_DIR  || "/input"
//   output dir: process.env.MAKEFUN_OUTPUT_DIR || "/output"
// Each regular "<id>.in" file in the input dir is written to "<id>.out".
//
// Byte-exactness: only LF (0x0A) is a line boundary. Every other byte --
// CR, BOM, NUL, non-ASCII UTF-8 bytes, trailing spaces -- is copied verbatim.
// The input is never decoded to a string, so no normalization or BOM
// stripping can happen. A trailing LF terminates the final line rather than
// introducing an extra empty line; a missing trailing LF is added on output.
//
// Complexity: O(n) time, O(n) output memory, O(1) extra working memory.
import fs from "node:fs";
import path from "node:path";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

fs.mkdirSync(outputDir, { recursive: true });

const names = fs
  .readdirSync(inputDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".in"))
  .map((entry) => entry.name)
  .sort();

function reverseLines(buf) {
  if (buf.length === 0) {
    return Buffer.alloc(0);
  }

  // contentEnd is the end of the last line's content. If the input ends with
  // LF, that byte only terminates the last line, so the content region ends
  // one byte earlier. For non-empty input, the output is always exactly
  // contentEnd + 1 bytes: sum(line bytes) + one LF after every line.
  const contentEnd =
    buf[buf.length - 1] === 10 ? buf.length - 1 : buf.length;
  const out = Buffer.allocUnsafe(contentEnd + 1);
  let writePos = 0;
  let lineEnd = contentEnd;

  // Walk lines from last to first and copy each line straight into the output,
  // followed by a single LF. No per-line arrays or Buffer objects are created.
  while (true) {
    const nl = lineEnd > 0 ? buf.lastIndexOf(10, lineEnd - 1) : -1;
    const lineStart = nl === -1 ? 0 : nl + 1;
    writePos += buf.copy(out, writePos, lineStart, lineEnd);
    out[writePos++] = 10;
    if (nl === -1) {
      break;
    }
    lineEnd = nl;
  }

  if (writePos !== out.length) {
    throw new Error(
      `internal length mismatch: wrote ${writePos}, expected ${out.length}`,
    );
  }
  return out;
}

function processFile(name) {
  const inPath = path.join(inputDir, name);
  const outPath = path.join(outputDir, name.slice(0, -3) + ".out");
  try {
    const data = fs.readFileSync(inPath);
    const result = reverseLines(data);
    fs.writeFileSync(outPath, result);
  } catch (err) {
    throw new Error(`failed to process ${name}: ${err.message}`, { cause: err });
  }
}

for (const name of names) {
  processFile(name);
}
