import DOMPurify from "dompurify";

// Keep basic formatting only: no attributes, styles, links or remote images.
const formatting = {
  ALLOWED_TAGS: ["p", "div", "br", "ul", "ol", "li", "strong", "b", "em", "i", "u"],
  ALLOWED_ATTR: [],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
};

export const sanitizeRichText = (html) =>
  DOMPurify.sanitize(typeof html === "string" ? html : "", formatting).trim();

export function richTextToPlainText(html) {
  if (typeof html !== "string" || !html.trim()) return "";
  const fragment = DOMPurify.sanitize(html, { ...formatting, RETURN_DOM_FRAGMENT: true });
  for (const element of fragment.querySelectorAll("br, p, div, li")) element.after("\n");
  return fragment.textContent.split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
}
