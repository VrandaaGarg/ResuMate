import { contrastColor } from "../../utils/portrait.js";
import { contrast, mix } from "./portraitHelpers.js";

/*
 * Turns normalized design settings (see normalizeSettings in utils/portrait.js) into CSS custom properties and
 * data attributes for `.pd-page`. Attributes appear only for customised controls, so defaults stay exact.
 */

// Keeps a colour if it reaches the ratio on the surface, else the surface's own black/white ink.
const inkOn = (hex, surface, minRatio) => (contrast(hex, surface) >= minRatio ? hex : contrastColor(surface));
const pageColors = { saffron: "#efefef", harbor: "#fafafb" };

// Light paper surfaces that custom headings sit on (Mocha: its sidebar only).
function paperSurface(id, accent) {
  if (id === "mocha") return mix(accent, "#f1e8e4", 0.86);
  if (id === "dusk") return "#f2f2f1";
  if (id === "parchment") return mix(accent, "#efede6", 0.95);
  return "";
}

// Template colours derived from the accent; Gild's name is display type (3:1), Dusk's cream also sets small text (4.5:1).
function templateColors(id, accent) {
  if (id === "mocha") return { "--side": paperSurface(id, accent) };
  if (id === "gild") return { "--gold-name": inkOn(mix("#c9a066", contrastColor(accent), 0.38), accent, 3) };
  if (id === "dusk") return { "--cream": inkOn(mix("#e9c98a", contrastColor(accent), 0.55), accent, 4.5) };
  return {};
}

export function designStyles(settings, id) {
  const { accentColor: accent, fontSize, columnWidth, columnGap, headingColor, dividerColor } = settings;

  const style = {
    ...templateColors(id, accent),
    "--entry-sp": settings.entrySpacing,
    "--line-scale": settings.lineSpacing,
    "--pd-job-scale": settings.jobTitleSize / fontSize,
    "--pd-company-scale": settings.companySize / fontSize,
    "--column-shift": `${columnWidth}%`,
    "--column-gap": `calc(${columnGap} * var(--u))`,
  };
  const attributes = {};

  if (columnWidth !== 0 || columnGap !== 0) attributes["data-columns"] = "custom";
  if (settings.headingFont !== "default") attributes["data-heading-font"] = settings.headingFont;
  if (settings.headingWeight !== "default") {
    attributes["data-heading-weight"] = settings.headingWeight;
    style["--heading-weight"] = settings.headingWeight;
  }
  if (settings.headingCase !== "default") {
    attributes["data-heading-case"] = settings.headingCase;
    style["--heading-case"] = settings.headingCase;
  }

  if (headingColor) {
    attributes["data-heading-color"] = "custom";
    style["--heading-color"] = inkOn(headingColor, pageColors[id] ?? "#ffffff", 4.5);
    if (id === "harbor") style["--heading-color-on-summary"] = inkOn(headingColor, "#e3e4e9", 4.5);
    style["--heading-color-on-accent"] = inkOn(headingColor, accent, 4.5);
    style["--heading-color-on-dark"] = inkOn(headingColor, "#202124", 4.5);
    // Matches --soft in PortraitDocument.jsx (accent mixed 42% toward white).
    style["--heading-color-on-soft"] = inkOn(headingColor, mix(accent, "#ffffff", 0.42), 4.5);
    const paper = paperSurface(id, accent);
    if (paper) style["--heading-color-on-paper"] = inkOn(headingColor, paper, 4.5);
  }

  if (settings.dividerStyle !== "default" || settings.dividerWidth !== 1 || dividerColor) {
    const effective = settings.dividerStyle === "default" ? "solid" : settings.dividerStyle;
    attributes["data-divider"] = effective;
    style["--divider-style"] = effective;
    style["--divider-width"] = `calc(${settings.dividerWidth} * var(--u))`;
    if (dividerColor) {
      style["--divider-color"] = dividerColor;
      style["--divider-color-on-accent"] = inkOn(dividerColor, accent, 1.6);
      style["--divider-color-on-dark"] = inkOn(dividerColor, "#202124", 1.6);
    }
  }

  return { style, attributes };
}
