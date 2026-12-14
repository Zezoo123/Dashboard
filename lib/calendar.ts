// Months that fall mostly inside Ramadan, as year * 12 + monthIndex. Public calendar facts, not sample data.
// Dealers run Ramadan offers, so discounts usually widen in these months.
export const RAMADAN: { label: string; from: number; to: number }[] = [
  { label: "Ramadan", from: 2021 * 12 + 3, to: 2021 * 12 + 3 },  // 13 Apr - 12 May 2021
  { label: "Ramadan", from: 2022 * 12 + 3, to: 2022 * 12 + 3 },  // 2 Apr - 1 May 2022
  { label: "Ramadan", from: 2023 * 12 + 2, to: 2023 * 12 + 3 },  // 23 Mar - 20 Apr 2023
  { label: "Ramadan", from: 2024 * 12 + 2, to: 2024 * 12 + 2 },  // 11 Mar - 9 Apr 2024
  { label: "Ramadan", from: 2025 * 12 + 2, to: 2025 * 12 + 2 },  // 1 - 29 Mar 2025
  { label: "Ramadan", from: 2026 * 12 + 1, to: 2026 * 12 + 2 },  // 18 Feb - 19 Mar 2026
];
