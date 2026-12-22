export type CountryStatus = 'un_member' | 'observer' | 'special_region';

export interface LocalityGroup {
  upazilaOrArea: string;
  items: string[];
}

export interface AdminDistrict {
  nameBn: string;
  nameEn: string;
  cities?: string[];
  upazilas: string[];
  localities?: LocalityGroup[]; // Notable unions, municipalities, towns & historic villages
}

export interface AdminDivision {
  nameBn: string;
  nameEn: string;
  hqCity?: string;
  districts: AdminDistrict[];
}

export interface CountryEntry {
  iso: string;
  continentId: string;
  nameBn: string;
  nameEn: string;
  capitalBn: string;
  capitalEn: string;
  status: CountryStatus;
  cities?: string[];
  divisions?: AdminDivision[];
  isSpecialRegion?: boolean;
}

export interface ContinentEntry {
  id: string;
  nameBn: string;
  nameEn: string;
  description: string;
}
