// frontend/src/utils/format.js

export const formatDate = (d) => {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
};

export const shortAddress = (addr) => {
  if (!addr) return "—";
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
};

export const getStatusColor = (status) => {
  const map = {
    Filed:       "#2563eb",
    UnderReview: "#d97706",
    Scheduled:   "#7c3aed",
    Hearing:     "#0891b2",
    Disposed:    "#16a34a",
    Closed:      "#6b7280",
    Appealed:    "#dc2626",
  };
  return map[status] || "#6b7280";
};

export const getOutcomeLabel = (outcome) => {
  const map = {
    Adjourned:          "Adjourned",
    PartHeard:          "Part-Heard",
    Concluded:          "Concluded",
    ExPartePassed:      "Ex-Parte Passed",
    Dismissed:          "Dismissed",
    SettledOutOfCourt:  "Settled Out of Court",
    JudgmentReserved:   "Judgment Reserved",
    JudgmentPronounced: "Judgment Pronounced",
  };
  return map[outcome] || outcome || "—";
};
