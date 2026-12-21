import DOMPurify from "dompurify";

// AI-written HTML keeps basic formatting only: no attributes, so no styles, links or remote images.
export const sanitizeRichText = (html) =>
  DOMPurify.sanitize(typeof html === "string" ? html : "", {
    ALLOWED_TAGS: ["p", "div", "br", "ul", "ol", "li", "strong", "b", "em", "i", "u"],
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  }).trim();
