import { useId } from "react";
import { HiCheck, HiPlus } from "react-icons/hi2";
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

export function Segmented({ label, value, options, onChange, disabled, stacked = false }) {
  return (
    <div role="radiogroup" aria-label={label} className="ed-seg">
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

export function RangeField({ label, value, min, max, step = 1, onChange, format = (v) => v, disabled }) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-[#132326]">
          {label}
        </label>
        <output htmlFor={id} className="ed-value">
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
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ed-range"
        style={{ "--ed-pct": `${pct}%` }}
      />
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
