/**
 * Generates the two smaller variants of the userscript from the documented
 * source, YouTube-Chad-Chat.full.user.js:
 *
 *   YouTube-Chad-Chat.user.js      JSDoc removed; other comments kept.
 *   YouTube-Chad-Chat.min.user.js  Minified; no comments at all.
 *
 * Both keep the UserScript header, with @updateURL and @downloadURL changed
 * to the variant's own file name. Run with `npm run build`.
 */
import { readFile, writeFile } from "node:fs/promises";
import { parse } from "acorn";
import { minify } from "terser";

const ROOT = new URL("../", import.meta.url);
const FULL_NAME = "YouTube-Chad-Chat.full.user.js";
const STANDARD_NAME = "YouTube-Chad-Chat.user.js";
const MIN_NAME = "YouTube-Chad-Chat.min.user.js";
const STYLESHEET_NAME = "YTCC_STYLESHEET";

const PARSE_OPTIONS = { ecmaVersion: "latest", sourceType: "script" };

/**
 * Splits a userscript into its header block and the code after it.
 * @param {string} source
 * @returns {{ header: string, body: string }} `header` has no trailing newline.
 */
function splitHeader(source) {
  const match = source.match(/^\/\/ ==UserScript==\n[\s\S]*?^\/\/ ==\/UserScript==$/m);
  if (!match || match.index !== 0) {
    throw new Error(`${FULL_NAME} does not start with a UserScript header.`);
  }
  return { header: match[0], body: source.slice(match[0].length) };
}

/**
 * Points the header's update and download URLs at another variant.
 * @param {string} header
 * @param {string} fileName
 * @returns {string}
 */
function retargetHeader(header, fileName) {
  return ["updateURL", "downloadURL"].reduce((result, key) => {
    const lines = result.match(new RegExp(`^// @${key}\\s.*$`, "gm")) || [];
    if (lines.length !== 1 || !lines[0].endsWith(`/${FULL_NAME}`)) {
      throw new Error(`Expected exactly one @${key}, ending in /${FULL_NAME}.`);
    }
    return result.replace(lines[0], lines[0].slice(0, -FULL_NAME.length) + fileName);
  }, header);
}

/**
 * Removes every JSDoc block, along with the blank lines that would
 * otherwise double up where it stood. All other text is left as it is.
 * @param {string} code
 * @returns {string}
 */
function stripJsDoc(code) {
  const comments = [];
  parse(code, { ...PARSE_OPTIONS, onComment: comments });

  let result = "";
  let position = 0;
  for (const { type, value, start, end } of comments) {
    if (type !== "Block" || !value.startsWith("*")) continue;

    result += code.slice(position, start);
    position = end;

    const indent = result.match(/(?:^|\n)([ \t]*)$/);
    const lineEnd = code.slice(end).match(/^[ \t]*\n/);
    if (indent && lineEnd) {
      // The comment has its lines to itself, so remove them whole.
      result = result.slice(0, result.length - indent[1].length);
      position += lineEnd[0].length;
      const blankLine = code.slice(position).match(/^[ \t]*\n/);
      if (blankLine && /(?:\n[ \t]*|\{)\n$/.test(result)) position += blankLine[0].length;
    } else {
      // An inline cast: also remove the space after it.
      position += code.slice(end).match(/^[ \t]*/)[0].length;
    }
  }
  return result + code.slice(position);
}

/**
 * Removes comments and spare whitespace from CSS. Spaces before a colon
 * stay, since `a :where(b)` and `a:where(b)` are different selectors.
 * @param {string} css
 * @returns {string}
 */
function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/ ?([{};,]) ?/g, "$1")
    .replace(/: /g, ":")
    .replace(/;}/g, "}")
    .trim();
}

/**
 * Minifies the CSS inside the stylesheet constant, which Terser leaves
 * alone because it is just a string to it.
 * @param {string} code
 * @returns {string}
 */
function minifyStylesheet(code) {
  let template = null;
  // The whole script is one IIFE; the constant is declared directly in it.
  for (const statement of parse(code, PARSE_OPTIONS).body) {
    for (const inner of statement.expression?.callee?.body?.body ?? []) {
      for (const { id, init } of inner.declarations ?? []) {
        if (id.name === STYLESHEET_NAME) template = init;
      }
    }
  }
  if (template?.type !== "TemplateLiteral" || template.expressions.length > 0) {
    throw new Error(`${STYLESHEET_NAME} was not found as a template literal without \${...}.`);
  }
  const { start, end } = template.quasis[0];
  return code.slice(0, start) + minifyCss(code.slice(start, end)) + code.slice(end);
}

/**
 * @param {string} code
 * @returns {Promise<string>}
 */
async function minifyCode(code) {
  const { code: result } = await minify(minifyStylesheet(code), {
    ecma: 2020,
    compress: { passes: 2 },
    format: { comments: false },
  });
  return `\n${result}\n`;
}

const source = await readFile(new URL(FULL_NAME, ROOT), "utf8");
const { header, body } = splitHeader(source);

const outputs = [
  [STANDARD_NAME, retargetHeader(header, STANDARD_NAME) + stripJsDoc(body)],
  [MIN_NAME, retargetHeader(header, MIN_NAME) + await minifyCode(body)],
];

// Check everything before writing anything, so a failure can't leave one
// variant newer than the other.
for (const [, text] of outputs) parse(text, PARSE_OPTIONS);
for (const [name, text] of outputs) await writeFile(new URL(name, ROOT), text);

for (const [name, text] of [[FULL_NAME, source], ...outputs]) {
  console.log(`${name.padEnd(32)}${(Buffer.byteLength(text) / 1000).toFixed(1).padStart(7)} KB`);
}
