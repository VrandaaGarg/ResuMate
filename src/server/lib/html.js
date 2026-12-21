const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const LINE_BREAK_TAGS = new Set(["br", "/p", "/div", "/li", "/h1", "/h2", "/h3", "/h4", "/h5", "/h6"]);
const TAG_NAME = /^\/?[a-z][a-z0-9]*/i;

// Single pass over the string (no backtracking regex), so large input can't stall the server.
export function htmlToText(value) {
  if (typeof value !== "string") return "";

  let text = "";
  let index = 0;
  while (index < value.length) {
    const open = value.indexOf("<", index);
    if (open === -1) {
      text += value.slice(index);
      break;
    }
    // A "<" not followed by a letter, "/" or "!" is plain text, such as "a < b".
    if (!/[a-z/!]/i.test(value[open + 1] ?? "")) {
      text += value.slice(index, open + 1);
      index = open + 1;
      continue;
    }
    const close = value.indexOf(">", open + 1);
    if (close === -1) {
      text += value.slice(index);
      break;
    }

    text += value.slice(index, open);
    const tag = TAG_NAME.exec(value.slice(open + 1, Math.min(close, open + 8)))?.[0].toLowerCase();
    if (tag === "li") text += "\n- ";
    else if (LINE_BREAK_TAGS.has(tag)) text += "\n";
    index = close + 1;
  }

  return text
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, entity) => ENTITIES[entity])
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

// True when a value (or anything nested in it) contains a letter or digit outside of HTML tags.
export function hasText(value, depth = 0) {
  if (typeof value === "string") return /[\p{L}\p{N}]/u.test(htmlToText(value));
  if (depth >= 4 || !value || typeof value !== "object") return false;
  return Object.values(value).some((item) => hasText(item, depth + 1));
}
