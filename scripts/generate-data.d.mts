export type GenerateOptions = { seed?: number; history?: number; share?: number; parts?: number; retention?: number };
export type GeneratedTable = { header: string[]; rows: (string | number)[][] };
export function generate(options?: GenerateOptions): Record<string, GeneratedTable>;
export function toCsv(table: GeneratedTable): string;
