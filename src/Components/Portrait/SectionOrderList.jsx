import { useId, useMemo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { HiBars3, HiEye, HiEyeSlash, HiLockClosed } from "react-icons/hi2";

import { hasData, sectionData } from "./portraitHelpers.js";
import { REGION_LABELS, REGION_ORDER, SECTION_REGIONS } from "./sectionRegions.js";

const titleCase = (id) => id.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function SortableRow({ id, label, hidden, empty, describedBy, onToggle, disabled }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex min-h-10 items-center gap-1.5 rounded-lg border bg-white py-1 pl-1 pr-1 motion-safe:transition-colors motion-safe:duration-150 ${
        isDragging ? "relative z-10 border-[#0f766e] bg-[#f6fbfa]" : "border-[color:var(--ws-warm-line,#e7e3db)] hover:border-[color:var(--ws-warm-line-strong,#d6d1c7)]"
      }`}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Reorder ${label}`}
        aria-describedby={describedBy}
        disabled={disabled}
        className="ed-focus flex h-8 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-[#6b7a7e] hover:bg-[var(--ws-paper-sunk,#f5f3ee)] hover:text-[#132326] active:cursor-grabbing disabled:cursor-not-allowed motion-safe:transition-colors motion-safe:duration-150"
        {...attributes}
        {...listeners}
      >
        <HiBars3 aria-hidden="true" className="text-[15px]" />
      </button>
      <span className={`min-w-0 flex-1 truncate text-[13.5px] font-medium ${hidden ? "text-[#57666a] line-through decoration-[#8a979a]" : "text-[#132326]"}`}>
        {label}
      </span>
      {empty && !hidden && (
        <span className="ed-chip shrink-0 border-dashed">No content</span>
      )}
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={!hidden}
        aria-label={`${hidden ? "Show" : "Hide"} ${label}`}
        title={hidden ? "Show section" : "Hide section"}
        className={`ed-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-md disabled:opacity-50 motion-safe:transition-colors motion-safe:duration-150 ${
          hidden ? "text-[#6b7a7e] hover:bg-[var(--ws-paper-sunk,#f5f3ee)] hover:text-[#132326]" : "text-[#0f766e] hover:bg-[#e7f3f1]"
        }`}
      >
        {hidden ? <HiEyeSlash aria-hidden="true" /> : <HiEye aria-hidden="true" />}
      </button>
    </li>
  );
}

function Region({ title, note, ids, labels, hiddenSet, emptySet, describedBy, onReorder, onToggle, disabled }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const announcements = useMemo(
    () => ({
      onDragStart: ({ active }) => `Picked up ${labels(active.id)}.`,
      onDragOver: ({ active, over }) =>
        over ? `${labels(active.id)} is now at position ${ids.indexOf(over.id) + 1} of ${ids.length}.` : undefined,
      onDragEnd: ({ active, over }) =>
        over ? `${labels(active.id)} dropped at position ${ids.indexOf(over.id) + 1} of ${ids.length}.` : `${labels(active.id)} dropped.`,
      onDragCancel: ({ active }) => `Reordering cancelled. ${labels(active.id)} returned to its place.`,
    }),
    [ids, labels]
  );

  const handleDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) onReorder(ids, active.id, over.id);
  };

  if (!ids.length) return null;

  return (
    <div className="space-y-2">
      {title && (
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <span className="ed-eyebrow">{title}</span>
          {note && <span className="text-[12px] text-[#57666a]">{note}</span>}
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="space-y-1">
            {ids.map((id) => (
              <SortableRow
                key={id}
                id={id}
                label={labels(id)}
                hidden={hiddenSet.has(id)}
                empty={emptySet.has(id)}
                describedBy={describedBy}
                disabled={disabled}
                onToggle={() => onToggle(id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}

/**
 * Section visibility + order. Sections live in fixed layout regions (columns, bands),
 * so each region is its own sortable list; order only matters within a region.
 */
export default function SectionOrderList({ templateId, settings, sectionLabels, resume, onChange, disabled }) {
  const instructionsId = useId();
  const order = settings.sectionOrder ?? [];
  const hidden = settings.hiddenSections ?? [];
  const hiddenSet = new Set(hidden);
  const data = useMemo(() => sectionData(resume), [resume]);
  const emptySet = new Set(order.filter((id) => !hasData(data[id])));

  const regionMap = SECTION_REGIONS[templateId] ?? { main: order };
  const placed = new Set(Object.values(regionMap).flat());
  const regions = REGION_ORDER.filter((r) => regionMap[r]).map((r) => ({
    key: r,
    ids: order.filter((id) => regionMap[r].includes(id)),
  }));
  const unplaced = order.filter((id) => !placed.has(id));
  const multiRegion = regions.filter((r) => r.ids.length).length > 1;

  const labels = (id) => sectionLabels?.[id] ?? titleCase(String(id));

  const reorder = (ids, activeId, overId) => {
    const from = ids.indexOf(activeId);
    const to = ids.indexOf(overId);
    if (from < 0 || to < 0) return;
    // Preserve the other column's slots so undoing a move restores the saved order.
    const moved = arrayMove(ids, from, to);
    const next = [...order];
    ids.forEach((id, index) => { next[order.indexOf(id)] = moved[index]; });
    onChange({ sectionOrder: next });
  };

  const toggle = (id) =>
    onChange({ hiddenSections: hiddenSet.has(id) ? hidden.filter((h) => h !== id) : [...hidden, id] });

  const shared = { labels, hiddenSet, emptySet, describedBy: instructionsId, onReorder: reorder, onToggle: toggle, disabled };

  if (!order.length) {
    return <p className="rounded-lg border border-dashed border-[color:var(--ws-warm-line,#e7e3db)] p-4 text-[13px] text-[#57666a]">This template has no reorderable sections.</p>;
  }

  return (
    <div className="space-y-5">
      <p id={instructionsId} className="sr-only">
        Press Space or Enter to pick up a section, use the arrow keys to move it, then press Space or Enter again to drop it.
        Press Escape to cancel. Sections can only move within their own column or band.
      </p>

      <div className="flex min-h-10 items-center gap-2.5 rounded-lg border border-dashed border-[color:var(--ws-warm-line-strong,#d6d1c7)] bg-[var(--ws-paper-sunk,#f5f3ee)] px-3 text-[13px] text-[#57666a]">
        <HiLockClosed className="shrink-0 text-[#6b7a7e]" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">Name, title &amp; photo</span>
        <span className="ed-eyebrow">Fixed</span>
      </div>

      {regions.map(({ key, ids }) => (
        <Region
          key={key}
          title={multiRegion ? REGION_LABELS[key].title : null}
          note={multiRegion ? REGION_LABELS[key].note : null}
          ids={ids}
          {...shared}
        />
      ))}
      <Region title="Not shown in this layout" note="No slot here" ids={unplaced} {...shared} />

      {emptySet.size > 0 && (
        <p className="px-0.5 text-[12px] leading-[18px] text-[#57666a]">
          Sections marked “No content” stay off the page until you add details.
        </p>
      )}

      <div className="flex min-h-8 items-center justify-between gap-2 border-t border-[color:var(--ws-warm-line,#e7e3db)] pt-3 text-[12.5px] text-[#57666a]">
        <span className="tabular-nums">
          {order.length - hidden.filter((h) => order.includes(h)).length} of {order.length} visible
        </span>
        {hidden.length > 0 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange({ hiddenSections: [] })}
            className="ws-btn ws-ghost"
          >
            <HiEye aria-hidden="true" /> Show all
          </button>
        )}
      </div>
    </div>
  );
}
