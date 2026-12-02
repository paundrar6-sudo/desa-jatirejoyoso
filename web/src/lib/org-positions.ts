export interface OrgPositionDef {
  value: string;
  label: string;
  tier: number;
  singular: boolean;
}

export const ORG_POSITIONS: OrgPositionDef[] = [
  { value: 'kades', label: 'Kepala Desa', tier: 1, singular: true },
  { value: 'sekdes', label: 'Sekretaris Desa', tier: 2, singular: true },
  { value: 'kasiPemerintahan', label: 'Kasi Pemerintahan', tier: 3, singular: true },
  { value: 'kasiKesejahteraan', label: 'Kasi Kesejahteraan', tier: 3, singular: true },
  { value: 'kasiPelayanan', label: 'Kasi Pelayanan', tier: 3, singular: true },
  { value: 'kaurTu', label: 'Kaur Tata Usaha', tier: 4, singular: true },
  { value: 'kaurKeuangan', label: 'Kaur Keuangan', tier: 4, singular: true },
  { value: 'kaurPerencanaan', label: 'Kaur Perencanaan', tier: 4, singular: true },
  { value: 'kadus', label: 'Kepala Dusun', tier: 5, singular: false },
  { value: 'staff', label: 'Staff Administrasi Desa', tier: 6, singular: false },
];

export const ORG_POSITION_VALUES = ORG_POSITIONS.map((item) => item.value);

export const DUSUN_NAMES = [
  'Dusun Dawuhan',
  'Dusun Balong',
  'Dusun Mergosingo',
  'Dusun Wonoayu',
  'Dusun Tamanayu',
] as const;

export function orgPositionDef(value: string): OrgPositionDef | null {
  return ORG_POSITIONS.find((item) => item.value === value) ?? null;
}
