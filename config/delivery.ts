export const governorates = {
  cairo: { en: 'Cairo', ar: 'القاهرة' }, giza: { en: 'Giza', ar: 'الجيزة' },
  alexandria: { en: 'Alexandria', ar: 'الإسكندرية' }, dakahlia: { en: 'Dakahlia', ar: 'الدقهلية' },
  'red-sea': { en: 'Red Sea', ar: 'البحر الأحمر' }, beheira: { en: 'Beheira', ar: 'البحيرة' },
  fayoum: { en: 'Fayoum', ar: 'الفيوم' }, gharbia: { en: 'Gharbia', ar: 'الغربية' },
  ismailia: { en: 'Ismailia', ar: 'الإسماعيلية' }, monufia: { en: 'Monufia', ar: 'المنوفية' },
  minya: { en: 'Minya', ar: 'المنيا' }, qalyubia: { en: 'Qalyubia', ar: 'القليوبية' },
  'new-valley': { en: 'New Valley', ar: 'الوادي الجديد' }, suez: { en: 'Suez', ar: 'السويس' },
  aswan: { en: 'Aswan', ar: 'أسوان' }, asyut: { en: 'Asyut', ar: 'أسيوط' },
  'beni-suef': { en: 'Beni Suef', ar: 'بني سويف' }, 'port-said': { en: 'Port Said', ar: 'بورسعيد' },
  damietta: { en: 'Damietta', ar: 'دمياط' }, sharqia: { en: 'Sharqia', ar: 'الشرقية' },
  'south-sinai': { en: 'South Sinai', ar: 'جنوب سيناء' }, 'kafr-el-sheikh': { en: 'Kafr El Sheikh', ar: 'كفر الشيخ' },
  matrouh: { en: 'Matrouh', ar: 'مطروح' }, luxor: { en: 'Luxor', ar: 'الأقصر' },
  qena: { en: 'Qena', ar: 'قنا' }, 'north-sinai': { en: 'North Sinai', ar: 'شمال سيناء' },
  sohag: { en: 'Sohag', ar: 'سوهاج' },
} as const
export type ZoneCode = keyof typeof governorates
export const zoneCodes = Object.keys(governorates) as ZoneCode[]
export const freeShippingThreshold = 1500
