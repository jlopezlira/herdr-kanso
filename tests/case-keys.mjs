export const CASE_PAIRS = [
  { a: "ΟΣ", b: "ος", macos: true, windows: true },
  { a: "ΟΣ", b: "οσ", macos: true, windows: true },
  { a: "ος", b: "οσ", macos: true, windows: true },
  { a: "Straße", b: "STRASSE", macos: true, windows: true },
  { a: "Équipe", b: "équipe", macos: true, windows: true },
  { a: "Caf\u{e9}", b: "CAFE\u{301}", macos: true, windows: false },
  { a: "İstanbul", b: "i\u{307}stanbul", macos: true, windows: true },
  { a: "ǅemal", b: "ǆemal", macos: true, windows: true },
  { a: "ﬃx", b: "FFIX", macos: true, windows: true },
  { a: "Ⅻ", b: "ⅻ", macos: true, windows: true },
  { a: "Apps", b: "apps", macos: true, windows: true },
  { a: "Apps", b: "Apes", macos: false, windows: false },
];
