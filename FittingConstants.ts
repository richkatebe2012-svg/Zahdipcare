// Hearing Aid Catalog
export interface CatalogItem {
  id: string;
  model: string;
  manufacturer: string;
  type: 'BTE' | 'ITE' | 'CIC' | 'RIC' | 'IIC' | 'Body-Worn';
  typeLabel: string;
  description: string;
  features: string[];
  batteryType: string;
  priceRange: string;
  suitableFor: string[];
  colors: string[];
  warrantyMonths: number;
}

export const HEARING_AID_CATALOG: CatalogItem[] = [
  {
    id: 'bte-basic-01',
    model: 'SoundClear BTE-100',
    manufacturer: 'SoundClear',
    type: 'BTE',
    typeLabel: 'Behind-The-Ear',
    description: 'Affordable and durable BTE hearing aid suitable for moderate to severe hearing loss.',
    features: ['Volume control', 'Telecoil', 'Feedback cancellation', 'Directional microphone'],
    batteryType: '675',
    priceRange: 'K2,500 - K4,000',
    suitableFor: ['Mild', 'Moderate', 'Severe'],
    colors: ['Beige', 'Silver', 'Black'],
    warrantyMonths: 24,
  },
  {
    id: 'bte-power-02',
    model: 'SoundClear BTE-200 Power',
    manufacturer: 'SoundClear',
    type: 'BTE',
    typeLabel: 'Behind-The-Ear (Power)',
    description: 'High-power BTE for severe to profound hearing loss with robust amplification.',
    features: ['High power output', 'Noise reduction', 'Telecoil', 'Volume control', 'Program button'],
    batteryType: '675',
    priceRange: 'K4,000 - K6,500',
    suitableFor: ['Severe', 'Profound'],
    colors: ['Beige', 'Brown', 'Black'],
    warrantyMonths: 24,
  },
  {
    id: 'ric-mid-03',
    model: 'AudiVox RIC-300',
    manufacturer: 'AudiVox',
    type: 'RIC',
    typeLabel: 'Receiver-In-Canal',
    description: 'Discreet RIC hearing aid with excellent sound quality for mild to moderate loss.',
    features: ['Bluetooth connectivity', 'Rechargeable', 'Noise reduction', 'Feedback cancellation', 'App control'],
    batteryType: 'Rechargeable Li-Ion',
    priceRange: 'K6,000 - K9,000',
    suitableFor: ['Mild', 'Moderate'],
    colors: ['Silver', 'Graphite', 'Champagne', 'Black'],
    warrantyMonths: 36,
  },
  {
    id: 'ite-basic-04',
    model: 'HearWell ITE-150',
    manufacturer: 'HearWell',
    type: 'ITE',
    typeLabel: 'In-The-Ear',
    description: 'Custom-molded ITE hearing aid for mild to moderately severe hearing loss.',
    features: ['Custom fit', 'Volume control', 'Telecoil', 'Directional microphone'],
    batteryType: '312',
    priceRange: 'K3,500 - K5,500',
    suitableFor: ['Mild', 'Moderate', 'Moderately Severe'],
    colors: ['Skin-tone match'],
    warrantyMonths: 24,
  },
  {
    id: 'cic-mini-05',
    model: 'HearWell CIC-50',
    manufacturer: 'HearWell',
    type: 'CIC',
    typeLabel: 'Completely-In-Canal',
    description: 'Nearly invisible CIC hearing aid for mild to moderate hearing loss.',
    features: ['Nearly invisible', 'Custom fit', 'Feedback cancellation', 'Automatic volume'],
    batteryType: '10',
    priceRange: 'K5,000 - K8,000',
    suitableFor: ['Mild', 'Moderate'],
    colors: ['Skin-tone match'],
    warrantyMonths: 24,
  },
  {
    id: 'body-worn-06',
    model: 'ZambiAid Body-100',
    manufacturer: 'ZambiAid',
    type: 'Body-Worn',
    typeLabel: 'Body-Worn',
    description: 'Robust body-worn hearing aid ideal for elderly patients and those with dexterity issues.',
    features: ['Large controls', 'High power', 'Durable', 'Easy battery replacement', 'Affordable'],
    batteryType: 'AA',
    priceRange: 'K800 - K1,500',
    suitableFor: ['Moderate', 'Severe', 'Profound'],
    colors: ['White', 'Beige'],
    warrantyMonths: 12,
  },
  {
    id: 'bte-child-07',
    model: 'SoundClear Paediatric BTE-P1',
    manufacturer: 'SoundClear',
    type: 'BTE',
    typeLabel: 'Behind-The-Ear (Paediatric)',
    description: 'Specially designed BTE for children with tamper-resistant battery door and LED indicator.',
    features: ['Tamper-resistant', 'LED indicator', 'Volume limiting', 'Directional mic', 'Durable'],
    batteryType: '13',
    priceRange: 'K3,000 - K5,000',
    suitableFor: ['Mild', 'Moderate', 'Severe'],
    colors: ['Blue', 'Pink', 'Green', 'Yellow', 'Red'],
    warrantyMonths: 36,
  },
  {
    id: 'ric-premium-08',
    model: 'AudiVox RIC-500 Premium',
    manufacturer: 'AudiVox',
    type: 'RIC',
    typeLabel: 'Receiver-In-Canal (Premium)',
    description: 'Premium RIC with advanced features including AI-powered noise management.',
    features: ['AI noise management', 'Bluetooth 5.0', 'Rechargeable', 'Tinnitus masking', 'Remote fitting', 'App control'],
    batteryType: 'Rechargeable Li-Ion',
    priceRange: 'K10,000 - K15,000',
    suitableFor: ['Mild', 'Moderate', 'Moderately Severe'],
    colors: ['Silver', 'Graphite', 'Champagne', 'Espresso', 'Black'],
    warrantyMonths: 36,
  },
];

export const EAR_MOLD_TYPES = [
  { value: 'full_shell', label: 'Full Shell', description: 'Fills the entire concha; best for severe loss' },
  { value: 'half_shell', label: 'Half Shell', description: 'Fills lower half of concha; moderate loss' },
  { value: 'canal', label: 'Canal', description: 'Fits in ear canal only; mild to moderate loss' },
  { value: 'skeleton', label: 'Skeleton', description: 'Open design with ring; comfortable for mild loss' },
  { value: 'open_dome', label: 'Open Dome', description: 'Dome tip for RIC aids; mild high-frequency loss' },
  { value: 'closed_dome', label: 'Closed Dome', description: 'Sealed dome for RIC aids; moderate loss' },
  { value: 'power_dome', label: 'Power Dome', description: 'Double dome for better seal; moderate-severe loss' },
  { value: 'custom_mold', label: 'Custom Mold', description: 'Impression-based custom fit; any degree of loss' },
  { value: 'swim_mold', label: 'Swim Mold', description: 'Waterproof mold for water activities' },
  { value: 'none', label: 'None / N/A', description: 'No ear mold needed for this ear' },
];

export const FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000];
export const FREQ_LABELS = ['250', '500', '1k', '2k', '4k', '8k'];

// NAL-NL2 simplified gain calculation (half-gain rule as approximation)
export function calculateRecommendedGain(hearingLossDb: number): number {
  if (hearingLossDb <= 20) return Math.round(hearingLossDb * 0.3);
  if (hearingLossDb <= 40) return Math.round(hearingLossDb * 0.4);
  if (hearingLossDb <= 60) return Math.round(hearingLossDb * 0.5);
  return Math.round(hearingLossDb * 0.55);
}

export function getHearingLevelLabel(avgDb: number): { label: string; color: string; bg: string } {
  if (avgDb <= 20) return { label: 'Normal', color: 'text-green-700', bg: 'bg-green-50 border-green-200' };
  if (avgDb <= 40) return { label: 'Mild Loss', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' };
  if (avgDb <= 55) return { label: 'Moderate', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' };
  if (avgDb <= 70) return { label: 'Mod. Severe', color: 'text-red-600', bg: 'bg-red-50 border-red-200' };
  if (avgDb <= 90) return { label: 'Severe', color: 'text-red-800', bg: 'bg-red-100 border-red-300' };
  return { label: 'Profound', color: 'text-red-900', bg: 'bg-red-200 border-red-400' };
}
