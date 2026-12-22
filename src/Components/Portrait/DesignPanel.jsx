import { useId, useMemo } from "react";
import { HiNoSymbol } from "react-icons/hi2";
import { FaAlignCenter, FaAlignJustify, FaAlignLeft, FaAlignRight, FaArrowRotateLeft } from "react-icons/fa6";
import { DesignGroup, OptionalColorField, RangeField, Segmented, SelectField, SwatchPicker } from "./EditorControls.jsx";
import { SECTION_REGIONS } from "./sectionRegions.js";
import { defaultSettings, sectionLabels } from "../../utils/portrait.js";

const ACCENTS = ["#0284c7", "#1d4ed8", "#0f766e", "#15803d", "#b45309", "#be123c", "#7c3aed", "#334155"];
const INKS = ["#132326", "#334155", "#57534e"];
const RULES = ["#cbd5e1", "#d6d3d1", "#94a3b8"];

const FONT_OPTIONS = [
  { value: "default", label: "Template", family: "inherit" },
  { value: "serif", label: "Serif", family: "Georgia, 'Times New Roman', serif" },
  { value: "sans", label: "Sans", family: "ui-sans-serif, system-ui, sans-serif" },
  { value: "mono", label: "Mono", family: "ui-monospace, SFMono-Regular, Menlo, monospace" },
];

const WEIGHT_OPTIONS = [
  { value: "default", label: "Template" },
  { value: "400", label: "Regular" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra bold" },
];

const CASE_OPTIONS = [
  { value: "default", label: "Template" },
  { value: "none", label: "As typed" },
  { value: "uppercase", label: "UPPERCASE" },
  { value: "capitalize", label: "Title Case" },
  { value: "lowercase", label: "lowercase" },
];

const ALIGN_OPTIONS = [
  { value: "left", ariaLabel: "Align left", icon: <FaAlignLeft aria-hidden="true" className="text-[15px]" /> },
  { value: "justify", ariaLabel: "Justify", icon: <FaAlignJustify aria-hidden="true" className="text-[15px]" /> },
  { value: "center", ariaLabel: "Align centre", icon: <FaAlignCenter aria-hidden="true" className="text-[15px]" /> },
  { value: "right", ariaLabel: "Align right", icon: <FaAlignRight aria-hidden="true" className="text-[15px]" /> },
];

// Sizes are shown relative to the 13px reference that templates are designed at.
const REFERENCE_SIZE = 13;
const formatScale = (v) => `${Math.round((v / REFERENCE_SIZE) * 100)}%`;
const scaleText = (v) => `${formatScale(v)} of template size`;
const formatTimes = (v) => `${v.toFixed(2)}×`;
const signed = (v, unit) => `${v > 0 ? "+" : "−"}${Math.abs(v)}${unit}`;
const formatMargin = (v) => (v === 0 ? "Template default" : signed(v, " mm"));
const relative = (v, unit, noun) => `${Math.abs(v)} ${unit} ${v > 0 ? "wider" : "narrower"} than template${noun}`;

const SIZE_FIELDS = [
  { name: "nameSize", label: "Name" },
  { name: "headingSize", label: "Section headings" },
  { name: "jobTitleSize", label: "Job titles" },
  { name: "companySize", label: "Company names" },
].map((f) => ({ ...f, min: 9, max: 20, step: 0.5, format: formatScale, valueText: scaleText }));
SIZE_FIELDS.push({ name: "fontSize", label: "Body text", min: 11, max: 17, step: 0.5, format: (v) => `${v}px`, valueText: (v) => `${v} pixels` });

const SPACING_FIELDS = [
  { name: "spacing", label: "Section spacing", hint: "Space between sections.", min: 0.7, max: 1.6 },
  { name: "entrySpacing", label: "Entry spacing", hint: "Space between jobs, degrees and projects.", min: 0.7, max: 1.6 },
  { name: "lineSpacing", label: "Line spacing", hint: "Space between lines of text.", min: 0.85, max: 1.35 },
].map((f) => ({ ...f, step: 0.05, format: formatTimes, valueText: (v) => `${v.toFixed(2)} times` }));

const MARGIN_FIELDS = [
  { name: "marginX", label: "Left & right" },
  { name: "marginY", label: "Top & bottom" },
].map((f) => ({ ...f, min: -4, max: 6, step: 0.5, format: formatMargin }));

const GROUP_KEYS = {
  typography: ["fontFamily", ...SIZE_FIELDS.map((f) => f.name)],
  spacing: SPACING_FIELDS.map((f) => f.name),
  headings: ["headingFont", "headingWeight", "headingCase", "headingColor"],
  dividers: ["dividerStyle", "dividerWidth", "dividerColor"],
  margins: MARGIN_FIELDS.map((f) => f.name),
  layout: ["columnWidth", "columnGap", "alignment"],
};

const sameValue = (a, b) => (typeof a === "string" && typeof b === "string" ? a.toLowerCase() === b.toLowerCase() : a === b);

function ResetAction({ show, label, onClick }) {
  if (!show) return null;
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="ws-btn ws-ghost -mr-1.5 shrink-0">
      <FaArrowRotateLeft aria-hidden="true" /> Default
    </button>
  );
}

function FieldLabel({ children }) {
  return <span className="mb-1.5 block text-[13px] font-medium text-[#132326]">{children}</span>;
}

function RuleIcon({ style }) {
  return <span aria-hidden="true" className="ed-rule-icon" style={{ borderTopStyle: style }} />;
}

/**
 * Design tab: accent, type, rhythm, headings, dividers, margins and layout as collapsible groups
 * so the 300px inspector stays scannable. Each group resets to the template's own defaults.
 */
export default function DesignPanel({ templateId, template, settings, onChange, openGroups, onToggleGroup }) {
  const uid = useId();
  const defaults = useMemo(() => defaultSettings(templateId), [templateId]);
  const changedKeys = (group) => GROUP_KEYS[group].filter((key) => !sameValue(settings[key], defaults[key]));
  const resetGroup = (group) => onChange(Object.fromEntries(GROUP_KEYS[group].map((key) => [key, defaults[key]])));

  const regions = SECTION_REGIONS[templateId] ?? {};
  const columnKind = regions.side ? "side" : regions.left ? "left" : null;
  // Templates like Parchment run one main column with a split pair beneath it; name that pair.
  const columnNote =
    columnKind === "left" && regions.main
      ? `Applies to the ${[...regions.left, ...(regions.right ?? [])].map((k) => sectionLabels[k]).join(" | ")} pair.`
      : `Relative to the template's ${columnKind === "side" ? "side panel" : "left column"}.`;

  const { accentColor: accent, dividerStyle, dividerWidth, dividerColor } = settings;
  const rulesHidden = dividerStyle === "none";
  const implicitSolid = dividerStyle === "default" && (dividerWidth !== defaults.dividerWidth || Boolean(dividerColor));
  const dividerNote = rulesHidden
    ? "Hidden. Pick a style to bring them back."
    : implicitSolid
      ? "Your width or colour turns the template rule into a solid line."
      : dividerStyle === "default"
        ? "Template rules. Change width or colour to customise."
        : null;

  const fontLabel = FONT_OPTIONS.find((f) => f.value === settings.fontFamily)?.label ?? "Template";
  const sizesChanged = changedKeys("typography").some((key) => key !== "fontFamily");
  const headingOverrides = changedKeys("headings").length;

  const group = (id, { title, summary, resetLabel }, children) => {
    const changed = changedKeys(id).length > 0;
    return (
      <DesignGroup
        id={`${uid}-${id}`}
        title={title}
        summary={summary}
        changed={changed}
        open={Boolean(openGroups[id])}
        onToggle={() => onToggleGroup(id)}
        action={<ResetAction show={changed} label={resetLabel} onClick={() => resetGroup(id)} />}
      >
        {children}
      </DesignGroup>
    );
  };

  const range = ({ name, ...f }) => (
    <RangeField key={name} {...f} value={settings[name]} onChange={(val) => onChange({ [name]: val })} />
  );

  return (
    <div className="ed-groups">
      <DesignGroup
        id={`${uid}-colour`}
        title="Accent colour"
        summary={sameValue(accent, defaults.accentColor) ? "Template colour" : `Custom · ${accent.toUpperCase()}`}
        changed={!sameValue(accent, defaults.accentColor)}
        open={Boolean(openGroups.colour)}
        onToggle={() => onToggleGroup("colour")}
        action={
          <ResetAction
            show={!sameValue(accent, defaults.accentColor)}
            label="Reset accent colour to template default"
            onClick={() => onChange({ accentColor: defaults.accentColor })}
          />
        }
      >
        <p className="mb-3 text-[12.5px] leading-[18px] text-[#57666a]">Headings, rules and highlights.</p>
        <SwatchPicker
          label="Accent colour"
          value={accent}
          defaultValue={template?.accentColor}
          swatches={[...new Set([template?.accentColor, ...ACCENTS].filter(Boolean))]}
          onChange={(c) => onChange({ accentColor: c })}
        />
      </DesignGroup>

      {group(
        "typography",
        {
          title: "Typography",
          summary: `${fontLabel} · ${sizesChanged ? "custom sizes" : "template sizes"}`,
          resetLabel: "Reset typography to template default",
        },
        <div className="space-y-5">
          <Segmented
            label="Font family"
            stacked
            value={settings.fontFamily}
            onChange={(val) => onChange({ fontFamily: val })}
            options={FONT_OPTIONS.map((f) => ({
              value: f.value,
              label: f.label,
              icon: (
                <span aria-hidden="true" className="text-[15px] leading-none" style={{ fontFamily: f.family }}>
                  Aa
                </span>
              ),
            }))}
          />
          <div role="group" aria-labelledby={`${uid}-text-size`} className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <span id={`${uid}-text-size`} className="ed-eyebrow">
                Text size
              </span>
              <span className="text-[11.5px] text-[#57666a]">100% = template size</span>
            </div>
            {SIZE_FIELDS.map(range)}
          </div>
        </div>
      )}

      {group(
        "spacing",
        {
          title: "Spacing",
          summary: SPACING_FIELDS.map((f) => formatTimes(settings[f.name])).join(" · "),
          resetLabel: "Reset spacing to template default",
        },
        <div className="space-y-4">{SPACING_FIELDS.map(range)}</div>
      )}

      {group(
        "headings",
        {
          title: "Section headings",
          summary: headingOverrides ? `${headingOverrides} custom ${headingOverrides === 1 ? "setting" : "settings"}` : "Template style",
          resetLabel: "Reset section headings to template default",
        },
        <div className="space-y-4">
          <div>
            <FieldLabel>Heading font</FieldLabel>
            <Segmented
              label="Heading font"
              stacked
              value={settings.headingFont}
              onChange={(val) => onChange({ headingFont: val })}
              options={FONT_OPTIONS.map((f) => ({
                value: f.value,
                label: f.label,
                icon: (
                  <span aria-hidden="true" className="text-[15px] font-bold leading-none" style={{ fontFamily: f.family }}>
                    Ab
                  </span>
                ),
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <SelectField label="Weight" value={settings.headingWeight} options={WEIGHT_OPTIONS} onChange={(val) => onChange({ headingWeight: val })} />
            <SelectField label="Letter case" value={settings.headingCase} options={CASE_OPTIONS} onChange={(val) => onChange({ headingCase: val })} />
          </div>
          <OptionalColorField label="Heading colour" value={settings.headingColor} swatches={[accent, ...INKS]} onChange={(c) => onChange({ headingColor: c })} />
        </div>
      )}

      {group(
        "dividers",
        {
          title: "Section dividers",
          summary: rulesHidden ? "Hidden" : implicitSolid ? "Solid · custom" : dividerStyle === "default" ? "Template rules" : `${dividerStyle} · ${dividerWidth} px`,
          resetLabel: "Reset section dividers to template default",
        },
        <div className="space-y-4">
          <div>
            <FieldLabel>Line style</FieldLabel>
            <Segmented
              label="Divider line style"
              stacked
              dense
              value={dividerStyle}
              onChange={(val) => onChange({ dividerStyle: val })}
              options={[
                { value: "default", label: "Default", ariaLabel: "Template default", icon: <RuleIcon style="double" /> },
                { value: "none", label: "None", icon: <HiNoSymbol aria-hidden="true" className="text-[15px]" /> },
                { value: "solid", label: "Solid", icon: <RuleIcon style="solid" /> },
                { value: "dashed", label: "Dashed", icon: <RuleIcon style="dashed" /> },
                { value: "dotted", label: "Dotted", icon: <RuleIcon style="dotted" /> },
              ]}
            />
            {dividerNote && (
              <p className="ed-note mt-2" data-tone={implicitSolid ? "info" : undefined}>
                {dividerNote}
              </p>
            )}
          </div>
          <RangeField
            label="Line width"
            value={dividerWidth}
            min={0.5}
            max={3}
            step={0.5}
            format={(val) => `${val} px`}
            valueText={(val) => `${val} pixels`}
            disabled={rulesHidden}
            onChange={(val) => onChange({ dividerWidth: val })}
          />
          <OptionalColorField
            label="Line colour"
            value={dividerColor}
            swatches={[accent, INKS[0], ...RULES]}
            disabled={rulesHidden}
            onChange={(c) => onChange({ dividerColor: c })}
          />
        </div>
      )}

      {group(
        "margins",
        {
          title: "Page margins",
          summary: changedKeys("margins").length ? "Custom margins" : "Template margins",
          resetLabel: "Reset page margins to template default",
        },
        <div className="space-y-4">
          <p className="text-[11.5px] leading-4 text-[#57666a]">Adjusts the built-in margins on every page.</p>
          {MARGIN_FIELDS.map(range)}
        </div>
      )}

      {group(
        "layout",
        {
          title: columnKind ? "Columns & alignment" : "Text alignment",
          summary: changedKeys("layout").length ? "Customised" : "Template layout",
          resetLabel: columnKind ? "Reset columns and alignment to template default" : "Reset text alignment to template default",
        },
        <div className="space-y-5">
          {columnKind && (
            <div role="group" aria-labelledby={`${uid}-columns`} className="ed-inset space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span id={`${uid}-columns`} className="ed-eyebrow">
                    Columns
                  </span>
                  <p className="mt-0.5 text-[11.5px] leading-4 text-[#57666a]">{columnNote}</p>
                </div>
                <span aria-hidden="true" className="ed-col-diagram" style={{ "--ed-col": settings.columnWidth, "--ed-gap": settings.columnGap }}>
                  <span />
                  <span />
                </span>
              </div>
              <RangeField
                label={columnKind === "side" ? "Side column width" : "Left column width"}
                value={settings.columnWidth}
                min={-5}
                max={5}
                step={1}
                format={(val) => (val === 0 ? "Template" : signed(val, "%"))}
                valueText={(val) => (val === 0 ? "Template width" : relative(val, Math.abs(val) === 1 ? "percentage point" : "percentage points", ""))}
                onChange={(val) => onChange({ columnWidth: val })}
              />
              <RangeField
                label="Column gap"
                value={settings.columnGap}
                min={-8}
                max={20}
                step={1}
                format={(val) => (val === 0 ? "Template" : signed(val, " px"))}
                valueText={(val) => (val === 0 ? "Template gap" : relative(val, "pixels", " gap"))}
                onChange={(val) => onChange({ columnGap: val })}
              />
            </div>
          )}
          <div>
            {columnKind && <FieldLabel>Text alignment</FieldLabel>}
            <Segmented label="Text alignment" value={settings.alignment} onChange={(val) => onChange({ alignment: val })} options={ALIGN_OPTIONS} />
          </div>
        </div>
      )}
    </div>
  );
}
