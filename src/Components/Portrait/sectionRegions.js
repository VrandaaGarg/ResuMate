const profileColumns = {
  left: ["contact", "skills", "education", "languages", "certifications", "interests"],
  right: ["description", "experience", "projects", "achievements", "activities", "references"],
};

const careerColumns = {
  left: ["contact", "education", "skills", "languages", "interests"],
  right: ["experience", "projects", "achievements", "certifications", "activities", "references"],
};

// Single source for where each section renders per template; used by PortraitDocument and the editor.
export const SECTION_REGIONS = {
  classic: {
    header: ["contact"],
    main: [
      "description",
      "experience",
      "education",
      "projects",
      "skills",
      "certifications",
      "achievements",
      "languages",
      "activities",
      "interests",
      "references",
    ],
  },
  sidebar: {
    side: ["contact", "skills", "languages", "certifications", "interests"],
    main: ["description", "experience", "projects", "education", "achievements", "activities", "references"],
  },
  standard: {
    header: ["contact"],
    main: [
      "description",
      "skills",
      "experience",
      "projects",
      "education",
      "certifications",
      "achievements",
      "languages",
      "activities",
      "interests",
      "references",
    ],
  },
  azure: {
    side: ["contact", "description", "skills", "languages", "certifications", "interests"],
    main: ["education", "experience", "projects", "achievements", "references", "activities"],
  },
  executive: {
    side: ["contact", "education", "skills", "languages", "certifications", "interests"],
    main: ["description", "experience", "projects", "achievements", "references", "activities"],
  },
  editorial: {
    header: ["contact"],
    top: ["description"],
    left: ["skills", "education", "certifications", "languages", "interests"],
    right: ["experience", "projects", "achievements", "references", "activities"],
  },
  evergreen: {
    side: ["contact", "skills", "languages", "interests"],
    main: ["description", "experience", "education", "projects", "certifications", "achievements", "activities", "references"],
  },
  prestige: {
    top: ["description"],
    left: ["contact", "education", "certifications", "languages", "achievements", "interests", "references"],
    right: ["skills", "experience", "projects", "activities"],
  },
  essential: {
    header: ["contact"],
    main: [
      "description",
      "experience",
      "education",
      "certifications",
      "skills",
      "projects",
      "achievements",
      "languages",
      "activities",
      "interests",
      "references",
    ],
  },
  amber: {
    top: ["description"],
    left: ["contact", "education", "languages", "references", "certifications"],
    right: ["experience", "interests", "skills", "projects", "achievements", "activities"],
  },
  slate: profileColumns,
  linen: profileColumns,
  tide: {
    left: ["description", "education", "experience", "activities"],
    right: ["skills", "languages", "projects", "certifications", "achievements", "references", "interests"],
    footer: ["contact"],
  },
  prism: {
    left: ["contact", "education", "languages", "certifications", "interests"],
    right: ["description", "experience", "skills", "projects", "achievements", "activities", "references"],
  },
  facet: profileColumns,
  folio: {
    top: ["description"],
    left: profileColumns.left,
    right: ["experience", "projects", "achievements", "activities", "references"],
  },
  mocha: profileColumns,
  dusk: profileColumns,
  gild: profileColumns,
  press: profileColumns,
  axis: profileColumns,
  mist: {
    header: ["contact"],
    main: ["description", "skills", "experience", "education", "projects", "achievements", "certifications", "languages", "references", "interests", "activities"],
  },
  parchment: {
    header: ["contact"],
    main: ["description", "skills", "experience", "projects", "achievements", "languages", "references", "interests", "activities"],
    left: ["education"],
    right: ["certifications"],
  },
  ember: {
    left: ["experience", "education", "languages", "projects", "activities"],
    right: ["description", "contact", "achievements", "references", "skills", "certifications", "interests"],
  },
  vector: {
    left: ["education", "experience", "projects", "certifications", "activities"],
    right: ["description", "contact", "languages", "skills", "achievements", "interests", "references"],
  },
  carbon: {
    left: careerColumns.left,
    right: ["description", ...careerColumns.right],
  },
  saffron: {
    left: ["description", "experience", "projects", "references", "activities"],
    right: ["contact", "education", "skills", "achievements", "interests", "languages", "certifications"],
  },
  harbor: { top: ["description"], ...careerColumns },
  crest: {
    left: ["description", "skills", "languages", "contact", "certifications", "interests", "references"],
    right: ["experience", "education", "achievements", "projects", "activities"],
  },
};

export const REGION_LABELS = {
  header: { title: "Header", note: "Under your name" },
  top: { title: "Top band", note: "Full width, above the columns" },
  side: { title: "Side column", note: "Fixed to the side panel" },
  left: { title: "Left column", note: "Moves within this column" },
  main: { title: "Main column", note: "Moves within this column" },
  right: { title: "Right column", note: "Moves within this column" },
  footer: { title: "Footer", note: "Below both columns" },
};

export const REGION_ORDER = ["header", "top", "side", "main", "left", "right", "footer"];
