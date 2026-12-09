export const RECAP_LABEL = "kanso.recap";

export const recapOf = (labels, on = true) => {
  const text = on ? String(labels?.[RECAP_LABEL] ?? "").trim() : "";
  return text || null;
};
