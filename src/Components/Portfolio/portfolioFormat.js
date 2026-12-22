// Display helpers shared by the portfolio body and Canvas.jsx.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthLabel = (m) => MONTHS[Number(m) - 1] || m;
export const join = (parts, sep) => parts.filter(Boolean).join(sep);
export const pad = (n) => String(n).padStart(2, "0");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const workMeta = (n) => plural(n, "project", "projects");
export const roleMeta = (n) => plural(n, "role", "roles");

export const host = (url) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./i, "") : "";
  } catch {
    return "";
  }
};

// "github.com/jane" reads better than a hostname alone; hrefs stay untouched.
export const handle = (url) => {
  try {
    const u = new URL(url);
    let path = u.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // Malformed escapes: keep the raw path.
    }
    return u.hostname.replace(/^www\./i, "") + path.replace(/\/+$/, "");
  } catch {
    return host(url);
  }
};
