import { useId } from "react";
import { HiCheck, HiChevronDown, HiPlus } from "react-icons/hi2";
import { contrastColor } from "../../utils/portrait.js";
import "./editor-ui.css";

const HEX = /^#[0-9a-f]{6}$/i;

export function PanelSection({ title, hint, action, children }) {
  return (
    <section className="border-b border-[#dfe5e5] py-5 first:pt-4 last:border-b-0">
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[13px] font-bold leading-5 text-[#132326]">{title}</h3>
          {hint && <p className="mt-0.5 text-[12.5px] leading-[18px] text-[#57666a]">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Segmented({ label, value, options, onChange, disabled, stacked = false, dense = false }) {
  return (
    <div role="radiogroup" aria-label={label} className={`ed-seg ${dense ? "ed-seg--dense" : ""}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          aria-label={opt.ariaLabel || undefined}
          title={opt.ariaLabel || undefined}
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={`ed-seg-opt ed-focus ${stacked ? "ed-seg-opt--stacked" : ""}`}
        >
          {opt.icon}
          {opt.label && <span className="truncate">{opt.label}</span>}
        </button>
      ))}
    </div>
  );
}

export function RangeField({ label, value, min, max, step = 1, onChange, format = (v) => v, valueText, hint, disabled }) {
  const id = useId();
  const hintId = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="min-w-0 text-[13px] font-medium text-[#132326]">
          {label}
        </label>
        <output htmlFor={id} className="ed-value shrink-0">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={String(valueText ? valueText(value) : format(value))}
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ed-range"
        style={{ "--ed-pct": `${pct}%` }}
      />
      {hint && (
        <p id={hintId} className="text-[11.5px] leading-4 text-[#57666a]">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SelectField({ label, value, options, onChange, disabled }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-[#132326]">
        {label}
      </label>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="ed-select ed-focus">
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Collapsible inspector group. The reset sits beside (not inside) the toggle so buttons never nest. */
export function DesignGroup({ id, title, summary, changed, open, onToggle, action, children }) {
  const bodyId = `${id}-body`;
  return (
    <section className="ed-group" data-open={open}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          id={`${id}-toggle`}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="ed-group-toggle ed-focus"
        >
          <HiChevronDown aria-hidden="true" className="ed-group-chevron" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-[13px] font-bold leading-5 text-[#132326]">{title}</span>
              {changed && (
                <span className="ed-dot" title="Customised">
                  <span className="sr-only">(customised)</span>
                </span>
              )}
            </span>
            {summary && <span className="block truncate text-[12px] font-normal leading-4 text-[#57666a]">{summary}</span>}
          </span>
        </button>
        {action}
      </div>
      <div id={bodyId} role="region" aria-labelledby={`${id}-toggle`} hidden={!open} className="ed-group-body">
        {children}
      </div>
    </section>
  );
}

/** Colour with an explicit "Template" choice ('' value) so overrides can always be undone. */
export function OptionalColorField({ label, value, swatches, onChange, disabled }) {
  const inputId = useId();
  const labelId = useId();
  const current = (value || "").toLowerCase();
  const list = [...new Set(swatches.filter(Boolean).map((s) => s.toLowerCase()))];
  const isCustom = Boolean(current) && !list.includes(current);
  const safe = HEX.test(value || "") ? value : list[0] && HEX.test(list[0]) ? list[0] : "#132326";
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-[13px] font-medium text-[#132326]">
          {label}
        </span>
        <span className="ed-value shrink-0">{current ? current.toUpperCase() : "Template"}</span>
      </div>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={!current}
          aria-label="Template default"
          title="Template default"
          disabled={disabled}
          onClick={() => onChange("")}
          className="ed-swatch ed-swatch--auto ed-focus"
        >
          {!current && <HiCheck aria-hidden="true" className="text-[13px] text-[#132326]" />}
        </button>
        <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[#dfe5e5]" />
        {list.map((color) => {
          const active = color === current;
          return (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={color.toUpperCase()}
              title={color.toUpperCase()}
              disabled={disabled}
              onClick={() => onChange(color.toUpperCase())}
              className="ed-swatch ed-swatch--sm ed-focus"
              style={{ backgroundColor: color, color: contrastColor(color) }}
            >
              {active && <HiCheck aria-hidden="true" className="text-[12px]" />}
            </button>
          );
        })}
        <label
          htmlFor={inputId}
          title="Custom colour"
          data-active={isCustom}
          className={`ed-swatch ed-swatch--sm ed-focus-within cursor-pointer overflow-hidden ${isCustom ? "" : "bg-white text-[#57666a]"}`}
          style={isCustom ? { backgroundColor: value, color: contrastColor(value) } : undefined}
        >
          {isCustom ? <HiCheck aria-hidden="true" className="text-[12px]" /> : <HiPlus aria-hidden="true" className="text-[13px]" />}
          <span className="sr-only">Custom {label.toLowerCase()}</span>
          <input
            id={inputId}
            type="color"
            value={safe}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

export function SwatchPicker({ label, value, swatches, onChange, defaultValue, disabled }) {
  const inputId = useId();
  const current = (value || "").toLowerCase();
  const safe = HEX.test(value || "") ? value : "#132326";
  const isCustom = !swatches.some((s) => s.toLowerCase() === current);
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2.5">
      {swatches.map((color) => {
        const active = color.toLowerCase() === current;
        const isDefault = defaultValue && color.toLowerCase() === defaultValue.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${color}${isDefault ? " (template default)" : ""}`}
            title={isDefault ? "Template default" : color}
            disabled={disabled}
            onClick={() => onChange(color)}
            className="ed-swatch ed-focus"
            style={{ backgroundColor: color, color: contrastColor(color) }}
          >
            {active && <HiCheck aria-hidden="true" className="text-[13px]" />}
            {isDefault && (
              <span aria-hidden="true" className="absolute -bottom-[7px] left-1/2 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-[#132326]" />
            )}
          </button>
        );
      })}
      <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[#dfe5e5]" />
      <label
        htmlFor={inputId}
        title="Custom colour"
        data-active={isCustom}
        className={`ed-swatch ed-focus-within cursor-pointer overflow-hidden ${isCustom ? "" : "bg-white text-[#57666a]"}`}
        style={isCustom ? { backgroundColor: safe, color: contrastColor(safe) } : undefined}
      >
        {isCustom ? <HiCheck aria-hidden="true" className="text-[13px]" /> : <HiPlus aria-hidden="true" className="text-sm" />}
        <span className="sr-only">Custom {label.toLowerCase()}</span>
        <input
          id={inputId}
          type="color"
          value={safe}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
