// Chart colours for the dark theme. Kept in a plain module so server pages can read them as values.
// The five categorical colours were checked on the dark card surface with the dataviz palette validator
// (lightness band, colour-blind separation, contrast): all pass.
export const BLUE = "#3b8bff";
export const AMBER = "#cf8f14";
export const GREY = "#7f8db0";
export const RED = "#e5534b";
export const TEAL = "#10a487";
export const PURPLE = "#8f74ee";
export const PINK = "#dd4f99";
/** Fixed order for categories. A sixth category is folded into "Other" (grey) by the caller. */
export const PALETTE = [BLUE, AMBER, TEAL, PURPLE, PINK];
/** Theme neutrals used inside charts. */
export const SURFACE = "#0e1833";
export const INK = "#eef2fb";
export const INK2 = "#9aa8c7";
