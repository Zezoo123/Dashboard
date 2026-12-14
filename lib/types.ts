// Row shapes after loading. Months are stored as year * 12 + monthIndex ("ym") so ranges are plain integers.
export type Vehicle = { key: number; modelKey: number; brand: string; saleYm: number; locationKey: number; customerRef: string; price: number };
export type Visit = { vehicleKey: number; brand: string; locationKey: number; ym: number; inWarranty: boolean; repeat: boolean; amount: number };
export type PartLine = { brand: string; locationKey: number; category: string; ym: number; requested: number; fulfilled: number };
/** One unsold car. `arrivalDay` is days since 1970-01-01, so ages are plain subtraction. */
export type Stock = { key: number; modelKey: number; brand: string; arrivalDay: number; location: string; status: string; price: number };
export type Model = { key: number; brand: string; name: string; segment: string; electric: boolean; alfardan: boolean };
export type Price = { modelKey: number; ym: number; amount: number; reason: string };
export type Location = { key: number; name: string };
export type Technician = { key: number; ref: string; locationKey: number };
export type Certification = { resourceKey: number; modelKey: number };

export type Db = {
  vehicles: Vehicle[]; visits: Visit[]; parts: PartLine[]; models: Model[]; prices: Price[];
  locations: Location[]; technicians: Technician[]; certifications: Certification[]; stock: Stock[];
  market: Map<number, number>;             // ym -> market units
  visitsByVehicle: Map<number, number[]>;   // vehicle key -> visit months
  brands: string[];
  asOfDay: number;                          // last day of the data, in days since 1970-01-01
  endYm: number;                            // first month AFTER the data ends (exclusive upper bound)
};
