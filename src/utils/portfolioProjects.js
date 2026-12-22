import { hash } from "../Components/Portfolio/artSeed.js";

export function projectPath(username, view) {
  const base = `/u/${encodeURIComponent(username)}`;
  if (view === "home") return base;
  return view === "archive" ? `${base}/project` : `${base}/project/${encodeURIComponent(view)}`;
}

// Use only the visible snapshot. Reordering or hiding a sibling must never retarget a link.
export function projectEntries(projects = []) {
  return projects.map((project, index) => {
    const { name = "", demo, github, description, image } = project;
    const label = name.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-").slice(0, 56).replace(/^-|-$/g, "") || "project";
    const fields = JSON.stringify([name, demo, github, description, image]);
    const slug = `${label}--${hash(fields).toString(36)}-${hash(`project:${fields}`).toString(36)}`;
    return { ...project, title: name || `Project ${index + 1}`, slug };
  });
}
