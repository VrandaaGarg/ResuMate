import React, { useCallback, useEffect, useRef, useState } from "react";
import { HiBold, HiItalic, HiListBullet, HiNumberedList, HiUnderline } from "react-icons/hi2";
import "../Pages/workspace-form.css";

const isBlank = (html) => !html || html === "<br>" || !String(html).replace(/<br\s*\/?>/g, "").trim();

const TOOLS = [
  { cmd: "bold", label: "Bold", icon: HiBold },
  { cmd: "italic", label: "Italic", icon: HiItalic },
  { cmd: "underline", label: "Underline", icon: HiUnderline },
  { sep: true },
  { cmd: "insertUnorderedList", label: "Bulleted list", icon: HiListBullet },
  { cmd: "insertOrderedList", label: "Numbered list", icon: HiNumberedList },
];

const readStates = () => {
  const next = {};
  for (const tool of TOOLS) {
    if (!tool.cmd) continue;
    try {
      next[tool.cmd] = document.queryCommandState(tool.cmd);
    } catch {
      next[tool.cmd] = false;
    }
  }
  return next;
};

/**
 * Small rich-text field (bold, italic, underline, lists). Emits HTML through onChange.
 * id / labelledBy / describedBy connect it to a visible label and hint.
 */
const RichTextInput = ({
  value,
  onChange,
  placeholder = "Type here…",
  id,
  labelledBy,
  describedBy,
  disabled = false,
}) => {
  const ref = useRef(null);
  const [isEmpty, setIsEmpty] = useState(() => isBlank(value));
  const [active, setActive] = useState({});
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (ref.current && value !== ref.current.innerHTML) {
      ref.current.innerHTML = value || "";
    }
    setIsEmpty(isBlank(value));
  }, [value]);

  const syncStates = useCallback(() => {
    if (ref.current && ref.current.contains(document.activeElement)) setActive(readStates());
  }, []);

  useEffect(() => {
    if (!focused) return undefined;
    document.addEventListener("selectionchange", syncStates);
    return () => document.removeEventListener("selectionchange", syncStates);
  }, [focused, syncStates]);

  const handleInput = () => {
    if (!ref.current) return;
    const html = ref.current.innerHTML;
    setIsEmpty(isBlank(html));
    onChange(html);
  };

  const format = (cmd) => {
    if (disabled || !ref.current) return;
    if (document.activeElement !== ref.current) ref.current.focus();
    document.execCommand("defaultParagraphSeparator", false, "p");
    document.execCommand(cmd, false, null);
    handleInput();
    setActive(readStates());
  };

  const handleKeyDown = (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    const cmd = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : null;
    if (!cmd) return;
    e.preventDefault();
    format(cmd);
  };

  return (
    <div className="wf-scope wf-rte" data-disabled={disabled || undefined}>
      <div className="wf-rte-toolbar" role="toolbar" aria-label="Text formatting" aria-controls={id}>
        {TOOLS.map((tool, i) => {
          if (tool.sep) return <span key={`sep-${i}`} className="wf-rte-sep" aria-hidden="true" />;
          const Icon = tool.icon;
          return (
            <button
              key={tool.cmd}
              type="button"
              className="wf-rte-btn"
              title={tool.label}
              aria-label={tool.label}
              aria-pressed={focused ? Boolean(active[tool.cmd]) : false}
              disabled={disabled}
              // Keep the caret/selection inside the editor while clicking.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => format(tool.cmd)}
            >
              <Icon size={15} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="wf-rte-area">
        {isEmpty && (
          <div className="wf-rte-placeholder" aria-hidden="true">
            {placeholder}
          </div>
        )}
        <div
          ref={ref}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-placeholder={placeholder}
          aria-disabled={disabled || undefined}
          tabIndex={disabled ? -1 : 0}
          contentEditable={!disabled}
          suppressContentEditableWarning
          spellCheck
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            setFocused(true);
            setActive(readStates());
          }}
          onBlur={() => setFocused(false)}
          onPaste={(e) => {
            e.preventDefault();
            const text = e.clipboardData.getData("text/plain");
            // Plain text only; escape it before inserting as HTML.
            const safe = text
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/\n/g, "<br>");
            document.execCommand("insertHTML", false, safe);
          }}
          className="wf-rte-editor"
        />
      </div>
    </div>
  );
};

export default RichTextInput;
