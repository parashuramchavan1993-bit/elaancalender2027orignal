import type { CalendarLanguage, CalendarObservance, CalendarYear, MonthlyEditionData } from '../types/elaan';

export const MONTH_NAMES = [
  { en: 'January', hi: 'जनवरी', ur: 'جنوری' },
  { en: 'February', hi: 'फ़रवरी', ur: 'فروری' },
  { en: 'March', hi: 'मार्च', ur: 'مارچ' },
  { en: 'April', hi: 'अप्रैल', ur: 'اپریل' },
  { en: 'May', hi: 'मई', ur: 'مئی' },
  { en: 'June', hi: 'जून', ur: 'جون' },
  { en: 'July', hi: 'जुलाई', ur: 'جولائی' },
  { en: 'August', hi: 'अगस्त', ur: 'اگست' },
  { en: 'September', hi: 'सितंबर', ur: 'ستمبر' },
  { en: 'October', hi: 'अक्टूबर', ur: 'اکتوبر' },
  { en: 'November', hi: 'नवंबर', ur: 'نومبر' },
  { en: 'December', hi: 'दिसंबर', ur: 'دسمبر' },
];

export const WEEKDAYS = {
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const HIJRI_MONTHS_HI = [
  'मुहर्रम',
  'सफ़र',
  'रबी-उल-अव्वल',
  'रबी-उस-सानी',
  'जमादि-उल-अव्वल',
  'जमादि-उस-सानी',
  'रजब',
  'शाबान',
  'रमज़ान',
  'शव्वाल',
  'ज़िल-क़ादा',
  'ज़िल-हिज्जा',
];

export const HIJRI_MONTHS_UR = [
  'محرم الحرام',
  'صفر المظفر',
  'ربیع الاول',
  'ربیع الثانی',
  'جمادی الاول',
  'جمادی الثانی',
  'رجب المرجب',
  'شعبان المعظم',
  'رمضان المبارک',
  'شوال المکرم',
  'ذوالقعدہ',
  'ذوالحجہ',
];

export interface HijriDateInfo {
  day: number;
  monthIndex: number; // 0..11
  year: number;
  monthNameHi: string;
  monthNameUr: string;
}

const hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

export function getHijriDate(date: Date): HijriDateInfo {
  try {
    const parts = hijriFormatter.formatToParts(date);
    const dayVal = Number(parts.find((p) => p.type === 'day')?.value ?? '1');
    const monthVal = Number(parts.find((p) => p.type === 'month')?.value ?? '1');
    const yearVal = Number(parts.find((p) => p.type === 'year')?.value ?? '1448');
    const mIdx = Math.max(0, Math.min(11, monthVal - 1));
    return {
      day: dayVal,
      monthIndex: mIdx,
      year: yearVal,
      monthNameHi: HIJRI_MONTHS_HI[mIdx],
      monthNameUr: HIJRI_MONTHS_UR[mIdx],
    };
  } catch {
    return {
      day: 1,
      monthIndex: 0,
      year: 1448,
      monthNameHi: HIJRI_MONTHS_HI[0],
      monthNameUr: HIJRI_MONTHS_UR[0],
    };
  }
}

export function getHijriSpanForMonth(year: CalendarYear, monthIndex: number): { hi: string; ur: string } {
  const firstDay = getHijriDate(new Date(year, monthIndex, 1));
  const lastDay = getHijriDate(new Date(year, monthIndex + 1, 0));
  if (firstDay.monthIndex === lastDay.monthIndex) {
    return {
      hi: `${firstDay.monthNameHi} ${firstDay.year} हिजरी`,
      ur: `${firstDay.monthNameUr} ${firstDay.year} ہجری`,
    };
  }
  return {
    hi: `${firstDay.monthNameHi} – ${lastDay.monthNameHi} ${lastDay.year} हिजरी`,
    ur: `${firstDay.monthNameUr} – ${lastDay.monthNameUr} ${lastDay.year} ہجری`,
  };
}

const SEASONAL_TIMINGS = [
  { fajr: '05:38', sunrise: '06:56', zuhr: '12:36', asr: '15:52', maghrib: '18:16', isha: '19:33' },
  { fajr: '05:32', sunrise: '06:48', zuhr: '12:41', asr: '16:04', maghrib: '18:34', isha: '19:48' },
  { fajr: '05:12', sunrise: '06:26', zuhr: '12:35', asr: '16:04', maghrib: '18:45', isha: '19:56' },
  { fajr: '04:46', sunrise: '06:02', zuhr: '12:26', asr: '15:55', maghrib: '18:51', isha: '20:06' },
  { fajr: '04:29', sunrise: '05:49', zuhr: '12:23', asr: '15:48', maghrib: '18:58', isha: '20:17' },
  { fajr: '04:27', sunrise: '05:51', zuhr: '12:27', asr: '15:52', maghrib: '19:05', isha: '20:27' },
  { fajr: '04:36', sunrise: '05:59', zuhr: '12:32', asr: '15:57', maghrib: '19:05', isha: '20:25' },
  { fajr: '04:48', sunrise: '06:07', zuhr: '12:31', asr: '15:55', maghrib: '18:54', isha: '20:11' },
  { fajr: '04:56', sunrise: '06:13', zuhr: '12:22', asr: '15:46', maghrib: '18:31', isha: '19:45' },
  { fajr: '05:03', sunrise: '06:20', zuhr: '12:13', asr: '15:32', maghrib: '18:06', isha: '19:21' },
  { fajr: '05:15', sunrise: '06:34', zuhr: '12:12', asr: '15:26', maghrib: '17:52', isha: '19:10' },
  { fajr: '05:30', sunrise: '06:49', zuhr: '12:22', asr: '15:36', maghrib: '17:58', isha: '19:16' },
];

const OBSERVANCES_BY_YEAR: Record<CalendarYear, Record<number, CalendarObservance[]>> = {
  2026: {
    0: [
      { day: 1, titleHi: 'नव वर्ष 2026', titleUr: 'نیا سال ٢٠٢٦', titleEn: 'New Year Day', category: 'community' },
      { day: 14, titleHi: 'मकर संक्रांति', titleUr: 'مکر سنکرانتی', titleEn: 'Makar Sankranti', category: 'community' },
      { day: 16, titleHi: 'शब-ए-मेराज', titleUr: 'شب معراج', titleEn: 'Shab-e-Miraj', category: 'islamic' },
      { day: 26, titleHi: 'गणतंत्र दिवस', titleUr: 'یومِ جمہوریہ', titleEn: 'Republic Day', category: 'national' },
    ],
    1: [
      { day: 3, titleHi: 'शब-ए-बरात', titleUr: 'شبِ برات', titleEn: 'Shab-e-Barat', category: 'islamic' },
      { day: 19, titleHi: 'रमज़ान प्रारंभ (संभावित)', titleUr: 'آغازِ رمضان المبارک (متوقع)', titleEn: 'Ramadan Begins', category: 'islamic' },
    ],
    2: [
      { day: 4, titleHi: 'होली / धुलेंडी', titleUr: 'ہولی', titleEn: 'Holi', category: 'community' },
      { day: 17, titleHi: 'शब-ए-क़द्र (27वीं रात)', titleUr: 'شبِ قدر (٢٧ویں شب)', titleEn: 'Laylatul Qadr', category: 'islamic' },
      { day: 21, titleHi: 'ईद-उल-फ़ित्र (संभावित)', titleUr: 'عید الفطر (متوقع)', titleEn: 'Eid-ul-Fitr', category: 'islamic' },
    ],
    3: [
      { day: 14, titleHi: 'डॉ. आंबेडकर जयंती', titleUr: 'ڈاکٹر امبیڈکر جینتی', titleEn: 'Dr. Ambedkar Jayanti', category: 'national' },
    ],
    4: [
      { day: 1, titleHi: 'महाराष्ट्र दिवस / मज़दूर दिवस', titleUr: 'یومِ مہاراشٹر / یومِ مزدور', titleEn: 'Maharashtra Day', category: 'national' },
      { day: 27, titleHi: 'ईद-उल-अज़हा (संभावित)', titleUr: 'عید الاضحیٰ (متوقع)', titleEn: 'Eid-ul-Adha', category: 'islamic' },
    ],
    5: [
      { day: 17, titleHi: 'इस्लामी नव वर्ष 1448 हिजरी', titleUr: 'اسلامی نیا سال ١٤٤٨ ہجری', titleEn: 'Islamic New Year 1448 AH', category: 'islamic' },
      { day: 26, titleHi: 'यौम-ए-आशूरा (10 मुहर्रम)', titleUr: 'یومِ عاشورہ (١٠ محرم)', titleEn: 'Ashura', category: 'islamic' },
    ],
    6: [
      { day: 29, titleHi: 'सावन प्रारंभ · मानसून बुलेटिन', titleUr: 'برسات کی خصوصی رہنمائی', titleEn: 'Monsoon Health Guide', category: 'community' },
    ],
    7: [
      { day: 15, titleHi: 'स्वतंत्रता दिवस', titleUr: 'یومِ آزادی', titleEn: 'Independence Day', category: 'national' },
      { day: 26, titleHi: 'ईद-ए-मिलाद-उन-नबी (संभावित)', titleUr: 'عید میلاد النبی ﷺ (متوقع)', titleEn: 'Eid-e-Milad', category: 'islamic' },
    ],
    8: [
      { day: 5, titleHi: 'शिक्षक दिवस', titleUr: 'یومِ اساتذہ', titleEn: 'Teachers Day', category: 'community' },
      { day: 14, titleHi: 'हिंदी दिवस · सामुदायिक संगोष्ठी', titleUr: 'یومِ ہندی و ادبی نشست', titleEn: 'Hindi Day', category: 'community' },
    ],
    9: [
      { day: 2, titleHi: 'गांधी जयंती', titleUr: 'گاندھی جینتی', titleEn: 'Gandhi Jayanti', category: 'national' },
      { day: 20, titleHi: 'विजयादशमी / दशहरा', titleUr: 'دسہرہ', titleEn: 'Dussehra', category: 'community' },
    ],
    10: [
      { day: 8, titleHi: 'दीपावली पर्व', titleUr: 'دیپاولی', titleEn: 'Diwali', category: 'community' },
      { day: 14, titleHi: 'बाल दिवस · शिक्षा विशेषांक', titleUr: 'یومِ اطفال · تعلیمی شمارہ', titleEn: 'Children Day', category: 'community' },
      { day: 26, titleHi: 'संविधान दिवस', titleUr: 'یومِ آئینِ ہند', titleEn: 'Constitution Day', category: 'national' },
    ],
    11: [
      { day: 11, titleHi: 'रजब प्रारंभ · वार्षिक समीक्षा', titleUr: 'آغازِ رجب · سالانہ جائزہ', titleEn: 'Rajab Begins', category: 'islamic' },
      { day: 25, titleHi: 'क्रिसमस · शीतकालीन अवकाश', titleUr: 'کرسمس · سرمائی تعطیلات', titleEn: 'Christmas', category: 'community' },
    ],
  },
  2027: {
    0: [
      { day: 1, titleHi: 'नव वर्ष 2027 · एलान कैलेंडर शुभारंभ', titleUr: 'نیا سال ٢٠٢٧ · اعلان کیلنڈر کا اجرا', titleEn: 'New Year 2027', category: 'community' },
      { day: 6, titleHi: 'शब-ए-मेराज (संभावित)', titleUr: 'شبِ معراج (متوقع)', titleEn: 'Shab-e-Miraj', category: 'islamic' },
      { day: 23, titleHi: 'शब-ए-बरात (संभावित)', titleUr: 'شبِ برات (متوقع)', titleEn: 'Shab-e-Barat', category: 'islamic' },
      { day: 26, titleHi: 'गणतंत्र दिवस', titleUr: 'یومِ جمہوریہ', titleEn: 'Republic Day', category: 'national' },
    ],
    1: [
      { day: 8, titleHi: 'रमज़ान प्रारंभ (संभावित)', titleUr: 'آغازِ رمضان المبارک (متوقع)', titleEn: 'Ramadan Begins', category: 'islamic' },
      { day: 19, titleHi: 'शिवाजी महाराज जयंती', titleUr: 'شیواجی مہاراج جینتی', titleEn: 'Shivaji Jayanti', category: 'community' },
    ],
    2: [
      { day: 6, titleHi: 'शब-ए-क़द्र (संभावित)', titleUr: 'شبِ قدر (متوقع)', titleEn: 'Laylatul Qadr', category: 'islamic' },
      { day: 10, titleHi: 'ईद-उल-फ़ित्र (संभावित)', titleUr: 'عید الفطر (متوقع)', titleEn: 'Eid-ul-Fitr', category: 'islamic' },
      { day: 22, titleHi: 'होली / रंगोत्सव', titleUr: 'ہولی', titleEn: 'Holi', category: 'community' },
    ],
    3: [
      { day: 14, titleHi: 'डॉ. भीमराव आंबेडकर जयंती', titleUr: 'ڈاکٹر امبیڈکر جینتی', titleEn: 'Ambedkar Jayanti', category: 'national' },
    ],
    4: [
      { day: 1, titleHi: 'महाराष्ट्र दिवस', titleUr: 'یومِ مہاراشٹر', titleEn: 'Maharashtra Day', category: 'national' },
      { day: 17, titleHi: 'ईद-उल-अज़हा (संभावित)', titleUr: 'عید الاضحیٰ (متوقع)', titleEn: 'Eid-ul-Adha', category: 'islamic' },
    ],
    5: [
      { day: 6, titleHi: 'इस्लामी नव वर्ष 1449 हिजरी', titleUr: 'اسلامی نیا سال ١٤٤٩ ہجری', titleEn: 'Islamic New Year 1449 AH', category: 'islamic' },
      { day: 15, titleHi: 'यौम-ए-आशूरा (10 मुहर्रम)', titleUr: 'یومِ عاشورہ (١٠ محرم)', titleEn: 'Ashura', category: 'islamic' },
    ],
    6: [
      { day: 21, titleHi: 'ख़रीफ़ कृषि एवं जल संरक्षण विशेष', titleUr: 'خریف زراعت اور آبی تحفظ', titleEn: 'Agriculture Guide', category: 'community' },
    ],
    7: [
      { day: 15, titleHi: 'स्वतंत्रता दिवस', titleUr: 'یومِ آزادی', titleEn: 'Independence Day', category: 'national' },
      { day: 15, titleHi: 'ईद-ए-मिलाद-उन-नबी (संभावित)', titleUr: 'عید میلاد النبی ﷺ (متوقع)', titleEn: 'Eid-e-Milad', category: 'islamic' },
    ],
    8: [
      { day: 5, titleHi: 'शिक्षक दिवस · युवा करियर मार्गदर्शन', titleUr: 'یومِ اساتذہ · تعلیمی رہنمائی', titleEn: 'Teachers Day', category: 'community' },
    ],
    9: [
      { day: 2, titleHi: 'गांधी जयंती · स्वच्छता अभियान', titleUr: 'گاندھی جینتی · صفائی مہم', titleEn: 'Gandhi Jayanti', category: 'national' },
      { day: 9, titleHi: 'दशहरा पर्व', titleUr: 'دسہرہ', titleEn: 'Dussehra', category: 'community' },
      { day: 29, titleHi: 'दीपावली पर्व', titleUr: 'دیپاولی', titleEn: 'Diwali', category: 'community' },
    ],
    10: [
      { day: 14, titleHi: 'बाल दिवस', titleUr: 'یومِ اطفال', titleEn: 'Children Day', category: 'community' },
      { day: 26, titleHi: 'संविधान दिवस', titleUr: 'یومِ آئینِ ہند', titleEn: 'Constitution Day', category: 'national' },
    ],
    11: [
      { day: 25, titleHi: 'क्रिसमस · शीतकालीन विशेषांक', titleUr: 'کرسمس · سالانہ ضمیمہ', titleEn: 'Christmas', category: 'community' },
      { day: 26, titleHi: 'शब-ए-मेराज (संभावित)', titleUr: 'شبِ معراج (متوقع)', titleEn: 'Shab-e-Miraj', category: 'islamic' },
    ],
  },
};

const EDITORIAL_TOPICS = [
  {
    kickerHi: 'संपादकीय लेख · नववर्ष संकल्प',
    kickerUr: 'ادارتی مضمون · نئے سال کا عزم',
    headlineHi: 'समय का सदुपयोग और परिवार में संवाद की संस्कृति',
    headlineUr: 'وقت کا صحیح استعمال اور خاندانی مکالمے کی اہمیت',
    summaryHi: 'डिजिटल व्यस्तता के बीच हर महीने घर के सभी सदस्यों के साथ बैठकर संवाद करना रिश्तों में नई ऊर्जा भरता है।',
    summaryUr: 'ڈیجیٹل مصروفیت کے اس دور میں ہر ماہ گھر کے تمام افراد کے ساتھ بیٹھ کر گفتگو کرنا رشتوں میں نئی جان ڈالتا ہے۔',
    bodyHi: [
      'नया वर्ष केवल तारीख़ों के बदलने का नाम नहीं है, बल्कि अपनी दैनिक दिनचर्या, स्वास्थ्य और सामाजिक ज़िम्मेदारियों को नए सिरे से व्यवस्थित करने का अवसर है।',
      'सुबह की नियमित दिनचर्या, बच्चों की पढ़ाई के लिए शांत वातावरण और बुज़ुर्गों के अनुभवों को सुनना एक संतुलित परिवार की बुनियाद है।',
      'एलान कैलेंडर का हर पृष्ठ आपको समय की पाबंदी के साथ-साथ समाज के प्रति सकारात्मक योगदान की याद दिलाता है।',
    ],
    bodyUr: [
      'نیا سال محض تاریخوں کے بدلنے کا نام نہیں، بلکہ اپنے روزمرہ کے معمولات، صحت اور سماجی ذمہ داریوں کو ازسرِنو منظم کرنے کا بہترین موقع ہے۔',
      'صبح کی باقاعدہ ترتیب، بچوں کی تعلیم کے لیے پرسکون ماحول اور بزرگوں کے تجربات سے رہنمائی حاصل کرنا ایک متوازن خاندان کی بنیاد ہے۔',
      'اعلان کیلنڈر کا ہر صفحہ آپ کو وقت کی پابندی کے ساتھ ساتھ معاشرے کی بھلائی میں مثبت کردار ادا کرنے کی یاد دلاتا ہے۔',
    ],
  },
  {
    kickerHi: 'स्वास्थ्य एवं जीवनशैली',
    kickerUr: 'صحت اور طرزِ زندگی',
    headlineHi: 'संतुलित आहार, रोज़ाना पैदल चलना और मानसिक सुकून',
    headlineUr: 'متوازن غذا، روزانہ چہل قدمی اور ذہنی سکون',
    summaryHi: 'मौसम के बदलाव के साथ खान-पान और नींद के समय को अनुशासित रखना दीर्घकालिक स्वास्थ्य की कुंजी है।',
    summaryUr: 'موسم کی تبدیلی کے ساتھ غذا اور نیند کے اوقات کو منظم رکھنا طویل مدتی صحت کی کنجی ہے۔',
    bodyHi: [
      'आधुनिक जीवनशैली में लगातार स्क्रीन के सामने समय बिताने से आंखों और मानसिक एकाग्रता पर असर पड़ता है। दिन में कम से कम 30 मिनट खुले में टहलना अत्यंत लाभकारी है।',
      'स्थानीय और मौसमी फल-सब्ज़ियों का उपयोग, पर्याप्त पानी पीना और समय पर सोना शरीर की रोग-प्रतिरोधक क्षमता को मज़बूत करता है।',
    ],
    bodyUr: [
      'جدید طرزِ زندگی میں اسکرین کے سامنے زیادہ وقت گزارنے سے آنکھوں اور ذہنی یکسوئی پر اثر پڑتا ہے۔ دن میں کم از کم ۳۰ منٹ کھلی فضا میں چہل قدمی بے حد مفید ہے۔',
      'مقامی اور موسمی پھلوں و سبزیوں کا استعمال، مناسب مقدار میں پانی پینا اور وقت پر سونا جسم کی قوتِ مدافعت کو مضبوط بناتا ہے۔',
    ],
  },
  {
    kickerHi: 'समाज एवं शिक्षा',
    kickerUr: 'معاشرہ اور تعلیم',
    headlineHi: 'युवाओं में कौशल विकास और डिजिटल साक्षरता',
    headlineUr: 'نوجوانوں میں ہنرمندی اور ڈیجیٹل خواندگی کا فروغ',
    summaryHi: 'केवल डिग्रियाँ ही नहीं, बल्कि व्यावहारिक कौशल और प्रामाणिक जानकारी की समझ आज के दौर की सबसे बड़ी ज़रूरत है।',
    summaryUr: 'صرف ڈگریاں ہی نہیں، بلکہ عملی ہنر اور مستند معلومات کی پہچان آج کے دور کی سب سے اہم ضرورت ہے۔',
    bodyHi: [
      'आज हर क्षेत्र में तकनीक का उपयोग बढ़ रहा है। विद्यार्थियों को भाषा की पकड़ के साथ-साथ डेटा, डिज़ाइन और संवाद कौशल भी सीखने चाहिए।',
      'मोहल्लों और कस्बों में पुस्तकालयों तथा करियर मार्गदर्शन केंद्रों की स्थापना से सैकड़ों विद्यार्थियों को सही दिशा मिल सकती है।',
    ],
    bodyUr: [
      'آج ہر شعبے میں ٹیکنالوجی کا استعمال بڑھ رہا ہے۔ طلبہ کو زبان پر عبور کے ساتھ ساتھ ڈیجیٹل مہارتیں اور ابلاغی صلاحیتیں بھی سیکھنی چاہئیں۔',
      'محلوں اور قصبوں میں کتب خانوں اور تعلیمی رہنمائی کے مراکز کے قیام سے سیکڑوں طلبہ کو درست سمت مل سکتی ہے۔',
    ],
  },
  {
    kickerHi: 'नागरिक जागरूकता',
    kickerUr: 'شہری بیداری',
    headlineHi: 'अफ़वाहों से बचाव और ज़िम्मेदार पत्रकारिता की पहचान',
    headlineUr: 'افواہوں سے بچاؤ اور ذمہ دار صحافت کی پہچان',
    summaryHi: 'सोशल मीडिया पर किसी भी संदेश को आगे बढ़ाने से पहले उसके स्रोत और तथ्य की पुष्टि करना हर नागरिक का कर्तव्य है।',
    summaryUr: 'سوشل میڈیا پر کسی بھی پیغام کو آگے بڑھانے سے پہلے اس کے مستند ذرائع اور حقائق کی تصدیق کرنا ہر شہری کی ذمہ داری ہے۔',
    bodyHi: [
      'तेज़ रफ़्तार इंटरनेट के दौर में बिना जाँची-परखी ख़बरें समाज में भ्रम फैलाती हैं। हमेशा विश्वसनीय न्यूज़ पोर्टल और आधिकारिक स्रोतों पर ही भरोसा करें।',
      'एलान न्यूज़ का प्रयास हमेशा सटीक, संतुलित और जनहित से जुड़ी खबरों को सरल भाषा में आप तक पहुँचाना रहा है।',
    ],
    bodyUr: [
      'تیز رفتار انٹرنیٹ کے دور میں غیر مصدقہ خبریں معاشرے میں الجھن پیدا کرتی ہیں۔ ہمیشہ مستند خبروں کے ذرائع اور سرکاری اعلانات پر ہی اعتماد کریں۔',
      'اعلان نیوز کی کوشش ہمیشہ درست، متوازن اور عوامی مفاد سے جڑی خبروں کو سادہ زبان میں آپ تک پہنچانا رہی ہے۔',
    ],
  },
  {
    kickerHi: 'परिवार और आर्थिक नियोजन',
    kickerUr: 'گھریلو معیشت اور بچت',
    headlineHi: 'घरेलू बजट, नियमित बचत और अनावश्यक खर्च पर नियंत्रण',
    headlineUr: 'گھریلو بجٹ، باقاعدہ بچت اور غیر ضروری اخراجات پر قابو',
    summaryHi: 'महीने की शुरुआत में आय और आवश्यक खर्चों की स्पष्ट सूची बनाना आर्थिक तनाव को काफ़ी कम कर देता है।',
    summaryUr: 'مہینے کے آغاز میں آمدنی اور ضروری اخراجات کی واضح فہرست بنا لینے سے مالی دباؤ میں نمایاں کمی آتی ہے۔',
    bodyHi: [
      'छोटी-छोटी नियमित बचत आगे चलकर बच्चों की उच्च शिक्षा और आपातकालीन चिकित्सा आवश्यकताओं में बड़ा सहारा बनती है।',
      'दिखावे के खर्चों से बचकर सादगी और योजनाबद्ध जीवन अपनाना हर परिवार को आत्मनिर्भर बनाता है।',
    ],
    bodyUr: [
      'چھوٹی مگر باقاعدہ بچت مستقبل میں بچوں کی اعلیٰ تعلیم اور ہنگامی طبی ضروریات میں بڑا سہارا بنتی ہے۔',
      'نمائشی اخراجات سے بچ کر سادگی اور منصوبہ بندی کے ساتھ زندگی گزارنا ہر خاندان کو خود کفیل بناتا ہے۔',
    ],
  },
  {
    kickerHi: 'पर्यावरण और जल संरक्षण',
    kickerUr: 'ماحولیات اور پانی کا تحفظ',
    headlineHi: 'हर घर एक पौधा और वर्षा जल संचयन की मुहिम',
    headlineUr: 'ہر گھر ایک پودا اور بارش کے پانی کے تحفظ کی مہم',
    summaryHi: 'बढ़ती गर्मी और घटते भूजल स्तर को संभालने के लिए हर नागरिक का छोटा सा प्रयास बड़ा बदलाव ला सकता है।',
    summaryUr: 'بڑھتی گرمی اور گرتے زیرِ زمین پانی کی سطح کو سنبھالنے کے لیے ہر شہری کی چھوٹی سی کوشش بڑا بدلاؤ لا سکتی ہے۔',
    bodyHi: [
      'मानसून से पहले छतों और आंगनों में वर्षा जल संरक्षण की व्यवस्था करना भविष्य के जल संकट से बचने का सबसे व्यावहारिक उपाय है।',
      'प्लास्टिक के उपयोग में कमी और स्थानीय वृक्षारोपण से हमारे मोहल्ले अधिक स्वच्छ और हरे-भरे बन सकते हैं।',
    ],
    bodyUr: [
      'برسات سے پہلے چھتوں اور صحنوں میں بارش کے پانی کو محفوظ کرنے کا انتظام کرنا مستقبل کے آبی بحران سے بچنے کا سب سے عملی طریقہ ہے۔',
      'پلاسٹک کے استعمال میں کمی اور مقامی شجرکاری سے ہمارے محلے زیادہ صاف اور سرسبز بن سکتے ہیں۔',
    ],
  },
  {
    kickerHi: 'अमन और सामुदायिक सद्भाव',
    kickerUr: 'امن اور سماجی ہم آہنگی',
    headlineHi: 'पड़ोसियों के प्रति कर्तव्य और साझा त्योहारों की मिठास',
    headlineUr: 'پڑوسیوں کے حقوق اور مشترکہ تہواروں کی مٹھاس',
    summaryHi: 'एक मज़बूत और सुरक्षित समाज की पहचान आपसी सम्मान, सहयोग और सुख-दुख में साथ खड़े रहने से होती है।',
    summaryUr: 'ایک مضبوط اور محفوظ معاشرے کی پہچان باہمی احترام، تعاون اور خوشی و غم میں ایک دوسرے کے ساتھ کھڑے رہنے سے ہوتی ہے۔',
    bodyHi: [
      'हमारी संस्कृति में अतिथि सत्कार, पड़ोसी की चिंता और ज़रूरतमंद की मदद को सर्वोच्च स्थान दिया गया है।',
      'जब विभिन्न समुदायों के लोग एक-दूसरे की खुशियों में शामिल होते हैं, तो शहर और देश की एकता और भी गहरी होती है।',
    ],
    bodyUr: [
      'ہماری تہذیب میں مہمان نوازی، پڑوسی کی خیرخواہی اور ضرورت مند کی مدد کو اعلیٰ مقام حاصل ہے۔',
      'جب مختلف طبقات کے لوگ ایک دوسرے کی خوشیوں میں شریک ہوتے ہیں تو شہر اور ملک کا اتحاد مزید مضبوط ہوتا ہے۔',
    ],
  },
  {
    kickerHi: 'स्वतंत्रता और राष्ट्र निर्माण',
    kickerUr: 'آزادی اور تعمیرِ وطن',
    headlineHi: 'संवैधानिक मूल्य, कर्तव्यनिष्ठा और स्वच्छ परिवेश',
    headlineUr: 'آئینی اقدار، فرض شناسی اور صاف ستھرا ماحول',
    summaryHi: 'सच्ची देशभक्ति अपने काम को ईमानदारी से करने, सार्वजनिक संपत्ति की रक्षा करने और स्वच्छता बनाए रखने में है।',
    summaryUr: 'سچی حب الوطنی اپنے کام کو دیانت داری سے انجام دینے، عوامی املاک کی حفاظت کرنے اور صفائی برقرار رکھنے میں ہے۔',
    bodyHi: [
      'अगस्त का महीना हमें स्वतंत्रता सेनानियों के त्याग और संविधान के समता, बंधुत्व और न्याय के आदर्शों का स्मरण कराता है।',
      'हर नागरिक यदि अपने आस-पास स्वच्छता और नियमों के पालन का संकल्प ले, तो बदलाव तुरंत दिखाई देने लगता है।',
    ],
    bodyUr: [
      'اگست کا مہینہ ہمیں مجاہدینِ آزادی کی قربانیوں اور آئین کے مساوات، اخوت اور انصاف کے اصولوں کی یاد دلاتا ہے۔',
      'اگر ہر شہری اپنے گردونواح میں صفائی اور قوانین کی پابندی کا عہد کر لے تو مثبت تبدیلی فوراً نظر آنے لگتی ہے۔',
    ],
  },
  {
    kickerHi: 'शिक्षक एवं ज्ञान परंपरा',
    kickerUr: 'استاد اور علمی روایت',
    headlineHi: 'किताबों से दोस्ती और बच्चों में पढ़ने की आदत',
    headlineUr: 'کتابوں سے دوستی اور بچوں میں مطالعے کا شوق',
    summaryHi: 'स्कूल के पाठ्यक्रम से आगे बढ़कर अच्छी कहानियाँ, जीवनी और इतिहास पढ़ना बच्चों की कल्पनाशक्ति को निखारता है।',
    summaryUr: 'اسکول کے نصاب سے آگے بڑھ کر اچھی کہانیاں، سوانح اور تاریخ پڑھنا بچوں کی تخلیقی صلاحیتوں کو نکھارتا ہے۔',
    bodyHi: [
      'शिक्षक समाज के वे शिल्पकार हैं जो बिना शोर के आने वाली पीढ़ियों का चरित्र गढ़ते हैं।',
      'घर में एक छोटा बुक-शेल्फ़ बनाना और सप्ताह में एक दिन बिना मोबाइल के किताब पढ़ना बेहद प्रेरक पहल है।',
    ],
    bodyUr: [
      'اساتذہ معاشرے کے وہ معمار ہیں جو خاموشی سے آنے والی نسلوں کے کردار کی تشکیل کرتے ہیں۔',
      'گھر میں کتابوں کا ایک چھوٹا گوشہ بنانا اور ہفتے میں ایک دن موبائل کے بغیر مطالعہ کرنا نہایت مفید عادت ہے۔',
    ],
  },
  {
    kickerHi: 'कृषि एवं ग्रामीण अर्थव्यवस्था',
    kickerUr: 'زراعت اور دیہی معیشت',
    headlineHi: 'मिट्टी का स्वास्थ्य, जैविक खेती और स्थानीय बाज़ार',
    headlineUr: 'مٹی کی صحت، نامیاتی کھیتی اور مقامی منڈیاں',
    summaryHi: 'किसानों की मेहनत और आधुनिक कृषि तकनीकों का मेल टिकाऊ विकास का आधार बनता है।',
    summaryUr: 'کسانوں کی محنت اور جدید زرعی طریقوں کا امتزاج پائیدار ترقی کی بنیاد بنتا ہے۔',
    bodyHi: [
      'अक्टूबर का महीना फसलों की कटाई और रबी की बुवाई की तैयारी का महत्वपूर्ण समय होता है।',
      'स्थानीय उत्पादकों और छोटे कारीगरों को प्रोत्साहित करना हमारे कस्बों की अर्थव्यवस्था को मज़बूत करता है।',
    ],
    bodyUr: [
      'اکتوبر کا مہینہ فصلوں کی کٹائی اور ربیع کی بوائی کی تیاری کا نہایت اہم وقت ہوتا ہے۔',
      'مقامی کاشتکاروں اور چھوٹے دستکاروں کی حوصلہ افزائی کرنا ہمارے قصبوں کی معیشت کو مستحکم بناتا ہے۔',
    ],
  },
  {
    kickerHi: 'बाल संरक्षण एवं भविष्य',
    kickerUr: 'بچوں کا تحفظ اور روشن مستقبل',
    headlineHi: 'स्वस्थ बचपन, खेल का मैदान और संवैधानिक जागरूकता',
    headlineUr: 'صحت مند بچپن، کھیل کا میدان اور آئینی شعور',
    summaryHi: 'नवंबर हमें बच्चों के सर्वांगीण विकास और भारतीय संविधान के मौलिक अधिकारों व कर्तव्यों की याद दिलाता है।',
    summaryUr: 'نومبر ہمیں بچوں کی ہمہ جہت نشوونما اور ہندوستانی آئین کے بنیادی حقوق و فرائض کی یاد دلاتا ہے۔',
    bodyHi: [
      'बच्चों को केवल परीक्षा के अंकों तक सीमित न रखकर उन्हें खेल, कला और विज्ञान की जिज्ञासा के लिए पर्याप्त समय दें।',
      '26 नवंबर का संविधान दिवस हमें लोकतांत्रिक मूल्यों के प्रति अपनी निष्ठा दोहराने का अवसर देता है।',
    ],
    bodyUr: [
      'بچوں کو صرف امتحانی نمبروں تک محدود نہ رکھیں بلکہ انہیں کھیل، فن اور سائنسی جستجو کے لیے بھی پورا وقت دیں۔',
      '۲۶ نومبر کا یومِ آئین ہمیں جمہوری اقدار اور شہری ذمہ داریوں سے اپنے عہد کو تازہ کرنے کا موقع فراہم کرتا ہے۔',
    ],
  },
  {
    kickerHi: 'वार्षिक सिंहावलोकन',
    kickerUr: 'سالانہ جائزہ اور آئندہ کی تیاری',
    headlineHi: 'बीते वर्ष की सीख और आने वाले कल की स्पष्ट योजना',
    headlineUr: 'گزشتہ سال کے اسباق اور آنے والے کل کی منصوبہ بندی',
    summaryHi: 'दिसंबर आत्मचिंतन, कृतज्ञता और अधूरे लक्ष्यों को शांति से पूरा करने का महीना है।',
    summaryUr: 'دسمبر خود احتسابی، شکر گزاری اور ادھورے مقاصد کو وقار کے ساتھ مکمل کرنے کا مہینہ ہے۔',
    bodyHi: [
      'पूरे साल में जो उपलब्धियाँ मिलीं उनके लिए आभार व्यक्त करें और जो काम अधूरे रहे उन्हें अगले कैलेंडर वर्ष की प्राथमिकता सूची में रखें।',
      'सर्दी के इस मौसम में बुज़ुर्गों और बेसहारा लोगों की मदद करना सबसे बड़ी मानव सेवा है।',
    ],
    bodyUr: [
      'پورے سال میں حاصل ہونے والی کامیابیوں پر شکر ادا کریں اور جو کام ادھورے رہ گئے انہیں آئندہ سال کی ترجیحات میں شامل کریں۔',
      'سردی کے اس موسم میں بزرگوں اور بے سہارا افراد کی مدد کرنا سب سے بڑی انسانی خدمت ہے۔',
    ],
  },
];

export function getMonthEditionData(
  year: CalendarYear,
  monthIndex: number
): MonthlyEditionData {
  const safeMonth = Math.max(0, Math.min(11, monthIndex));
  const names = MONTH_NAMES[safeMonth];
  const hijriSpan = getHijriSpanForMonth(year, safeMonth);
  const editorial = EDITORIAL_TOPICS[safeMonth];
  const observances = OBSERVANCES_BY_YEAR[year]?.[safeMonth] ?? [];

  return {
    year,
    monthIndex: safeMonth,
    frontPageNumber: safeMonth * 2 + 1,
    backPageNumber: safeMonth * 2 + 2,
    monthNameHi: names.hi,
    monthNameUr: names.ur,
    monthNameEn: names.en,
    hijriSpanHi: hijriSpan.hi,
    hijriSpanUr: hijriSpan.ur,
    seasonNoteHi: `${names.hi} ${year} · पृष्ठ ${safeMonth * 2 + 1} (मासिक कैलेंडर)`,
    seasonNoteUr: `${names.ur} ${year} · صفحہ ${safeMonth * 2 + 1} (ماہانہ کیلنڈر)`,
    observances,
    featuredArticle: {
      ...editorial,
      readMinutes: 3,
      authorHi: 'एलान न्यूज़ संपादकीय डेस्क',
      authorUr: 'اعلان نیوز ادارتی ڈیسک',
    },
    secondaryNotesHi: [
      {
        title: 'प्रमुख पर्व एवं तिथियाँ',
        detail:
          observances.length > 0
            ? observances.map((o) => `${o.day} ${names.hi}: ${o.titleHi}`).join(' · ')
            : `${names.hi} ${year} में सामुदायिक एवं दैनिक पंचांग मार्गदर्शन।`,
      },
      {
        title: 'एलान डिजिटल जुड़ाव',
        detail: 'दैनिक समाचार बुलेटिन, वीडियो रिपोर्ट और विशेष लेखों के लिए Calendar Plus टैब देखें।',
      },
    ],
    secondaryNotesUr: [
      {
        title: 'اہم ایام اور تواریخ',
        detail:
          observances.length > 0
            ? observances.map((o) => `${o.day} ${names.ur}: ${o.titleUr}`).join(' · ')
            : `${names.ur} ${year} کے لیے روزانہ ہجری و شمسی تواریخ کی رہنمائی۔`,
      },
      {
        title: 'اعلان ڈیجیٹل رابطہ',
        detail: 'تازہ ترین خبروں، ویڈیو بلیٹن اور خصوصی مضامین کے لیے Calendar Plus دیکھیں۔',
      },
    ],
    almanacTimings: SEASONAL_TIMINGS[safeMonth],
  };
}

export function detectInitialCalendarPosition(now = new Date()): {
  year: CalendarYear;
  monthIndex: number;
  todayDay: number;
  isCurrentEditionMonth: boolean;
} {
  const realYear = now.getFullYear();
  const realMonth = now.getMonth();
  const realDay = now.getDate();

  if (realYear <= 2026) {
    return {
      year: 2026,
      monthIndex: realYear === 2026 ? realMonth : 0,
      todayDay: realDay,
      isCurrentEditionMonth: realYear === 2026,
    };
  }
  if (realYear === 2027) {
    return {
      year: 2027,
      monthIndex: realMonth,
      todayDay: realDay,
      isCurrentEditionMonth: true,
    };
  }
  return {
    year: 2027,
    monthIndex: realMonth,
    todayDay: realDay,
    isCurrentEditionMonth: false,
  };
}

export function getMonthGridDays(year: CalendarYear, monthIndex: number): Array<{
  day: number | null;
  hijriDay: number | null;
  hijriMonthNameHi?: string;
  hijriMonthNameUr?: string;
  isFriday: boolean;
  isSunday: boolean;
  observances: CalendarObservance[];
}> {
  const firstWeekday = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthObservances = OBSERVANCES_BY_YEAR[year]?.[monthIndex] ?? [];

  const cells: Array<{
    day: number | null;
    hijriDay: number | null;
    hijriMonthNameHi?: string;
    hijriMonthNameUr?: string;
    isFriday: boolean;
    isSunday: boolean;
    observances: CalendarObservance[];
  }> = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({
      day: null,
      hijriDay: null,
      isFriday: false,
      isSunday: false,
      observances: [],
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    const weekday = dt.getDay();
    const hijri = getHijriDate(dt);
    cells.push({
      day: d,
      hijriDay: hijri.day,
      hijriMonthNameHi: hijri.monthNameHi,
      hijriMonthNameUr: hijri.monthNameUr,
      isFriday: weekday === 5,
      isSunday: weekday === 0,
      observances: monthObservances.filter((o) => o.day === d),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      day: null,
      hijriDay: null,
      isFriday: false,
      isSunday: false,
      observances: [],
    });
  }

  return cells;
}

export function getLanguageFontClass(language: CalendarLanguage): string {
  return language === 'ur' ? 'font-urdu' : 'font-hindi';
}
