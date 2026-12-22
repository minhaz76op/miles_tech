export interface DistrictInfo {
  nameEn: string;
  nameBn: string;
}

export interface DivisionInfo {
  nameEn: string;
  nameBn: string;
  districts: DistrictInfo[];
}

/**
 * All 8 divisions and 64 districts of Bangladesh (English & Bengali).
 * Exact parity with Android `BangladeshLocations.kt`.
 */
export const BANGLADESH_DIVISIONS: DivisionInfo[] = [
  {
    nameEn: 'Dhaka',
    nameBn: 'ঢাকা',
    districts: [
      { nameEn: 'Dhaka', nameBn: 'ঢাকা' },
      { nameEn: 'Gazipur', nameBn: 'গাজীপুর' },
      { nameEn: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ' },
      { nameEn: 'Tangail', nameBn: 'টাঙ্গাইল' },
      { nameEn: 'Faridpur', nameBn: 'ফরিদপুর' },
      { nameEn: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ' },
      { nameEn: 'Manikganj', nameBn: 'মানিকগঞ্জ' },
      { nameEn: 'Munshiganj', nameBn: 'মুন্সীগঞ্জ' },
      { nameEn: 'Narsingdi', nameBn: 'নরসিংদী' },
      { nameEn: 'Gopalganj', nameBn: 'গোপালগঞ্জ' },
      { nameEn: 'Madaripur', nameBn: 'মাদারীপুর' },
      { nameEn: 'Rajbari', nameBn: 'রাজবাড়ী' },
      { nameEn: 'Shariatpur', nameBn: 'শরীয়তপুর' },
    ],
  },
  {
    nameEn: 'Chattogram',
    nameBn: 'চট্টগ্রাম',
    districts: [
      { nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম' },
      { nameEn: "Cox's Bazar", nameBn: 'কক্সবাজার' },
      { nameEn: 'Cumilla', nameBn: 'কুমিল্লা' },
      { nameEn: 'Feni', nameBn: 'ফেনী' },
      { nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া' },
      { nameEn: 'Noakhali', nameBn: 'নোয়াখালী' },
      { nameEn: 'Chandpur', nameBn: 'চাঁদপুর' },
      { nameEn: 'Lakshmipur', nameBn: 'লক্ষ্মীপুর' },
      { nameEn: 'Khagrachhari', nameBn: 'খাগড়াছড়ি' },
      { nameEn: 'Rangamati', nameBn: 'রাঙ্গামাটি' },
      { nameEn: 'Bandarban', nameBn: 'বান্দরবান' },
    ],
  },
  {
    nameEn: 'Rajshahi',
    nameBn: 'রাজশাহী',
    districts: [
      { nameEn: 'Rajshahi', nameBn: 'রাজশাহী' },
      { nameEn: 'Bogura', nameBn: 'বগুড়া' },
      { nameEn: 'Pabna', nameBn: 'পাবনা' },
      { nameEn: 'Sirajganj', nameBn: 'সিরাজগঞ্জ' },
      { nameEn: 'Naogaon', nameBn: 'নওগাঁ' },
      { nameEn: 'Natore', nameBn: 'নাটোর' },
      { nameEn: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ' },
      { nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট' },
    ],
  },
  {
    nameEn: 'Khulna',
    nameBn: 'খুলনা',
    districts: [
      { nameEn: 'Khulna', nameBn: 'খুলনা' },
      { nameEn: 'Jashore', nameBn: 'যশোর' },
      { nameEn: 'Kushtia', nameBn: 'কুষ্টিয়া' },
      { nameEn: 'Satkhira', nameBn: 'সাতক্ষীরা' },
      { nameEn: 'Bagerhat', nameBn: 'বাগেরহাট' },
      { nameEn: 'Jhenaidah', nameBn: 'ঝিনাইদহ' },
      { nameEn: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা' },
      { nameEn: 'Meherpur', nameBn: 'মেহেরপুর' },
      { nameEn: 'Magura', nameBn: 'মাগুরা' },
      { nameEn: 'Narail', nameBn: 'নড়াইল' },
    ],
  },
  {
    nameEn: 'Barishal',
    nameBn: 'বরিশাল',
    districts: [
      { nameEn: 'Barishal', nameBn: 'বরিশাল' },
      { nameEn: 'Patuakhali', nameBn: 'পটুয়াখালী' },
      { nameEn: 'Bhola', nameBn: 'ভোলা' },
      { nameEn: 'Pirojpur', nameBn: 'পিরোজপুর' },
      { nameEn: 'Barguna', nameBn: 'বরগুনা' },
      { nameEn: 'Jhalokati', nameBn: 'ঝালকাঠি' },
    ],
  },
  {
    nameEn: 'Sylhet',
    nameBn: 'সিলেট',
    districts: [
      { nameEn: 'Sylhet', nameBn: 'সিলেট' },
      { nameEn: 'Moulvibazar', nameBn: 'মৌলভীবাজার' },
      { nameEn: 'Habiganj', nameBn: 'হবিগঞ্জ' },
      { nameEn: 'Sunamganj', nameBn: 'সুনামগঞ্জ' },
    ],
  },
  {
    nameEn: 'Rangpur',
    nameBn: 'রংপুর',
    districts: [
      { nameEn: 'Rangpur', nameBn: 'রংপুর' },
      { nameEn: 'Dinajpur', nameBn: 'দিনাজপুর' },
      { nameEn: 'Kurigram', nameBn: 'কুড়িগ্রাম' },
      { nameEn: 'Gaibandha', nameBn: 'গাইবান্ধা' },
      { nameEn: 'Nilphamari', nameBn: 'নীলফামারী' },
      { nameEn: 'Lalmonirhat', nameBn: 'লালমনিরহাট' },
      { nameEn: 'Thakurgaon', nameBn: 'ঠাকুরগাঁও' },
      { nameEn: 'Panchagarh', nameBn: 'পঞ্চগড়' },
    ],
  },
  {
    nameEn: 'Mymensingh',
    nameBn: 'ময়মনসিংহ',
    districts: [
      { nameEn: 'Mymensingh', nameBn: 'ময়মনসিংহ' },
      { nameEn: 'Jamalpur', nameBn: 'জামালপুর' },
      { nameEn: 'Netrokona', nameBn: 'নেত্রকোণা' },
      { nameEn: 'Sherpur', nameBn: 'শেরপুর' },
    ],
  },
];

export function findDivision(name: string): DivisionInfo | undefined {
  const trimmed = name.trim().toLowerCase();
  return BANGLADESH_DIVISIONS.find(
    (d) =>
      d.nameEn.toLowerCase() === trimmed ||
      d.nameBn === name.trim() ||
      (trimmed === 'chittagong' && d.nameEn === 'Chattogram') ||
      (trimmed === 'barisal' && d.nameEn === 'Barishal')
  );
}

export function getDistrictsForDivision(divisionName: string): DistrictInfo[] {
  return findDivision(divisionName)?.districts ?? BANGLADESH_DIVISIONS[0].districts;
}

export function isInsideDhakaLocation(division: string, district: string): boolean {
  const div = division.trim().toLowerCase();
  const dist = district.trim().toLowerCase();
  return (
    (div === 'dhaka' || division.trim() === 'ঢাকা') &&
    (dist === 'dhaka' || district.trim() === 'ঢাকা')
  );
}
