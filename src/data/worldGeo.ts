import type { AdminDivision, ContinentEntry, CountryEntry, CountryStatus } from './worldTypes';
import { BANGLADESH_DIVISIONS } from './bangladeshGeo';

export const CONTINENTS: ContinentEntry[] = [
  {
    id: 'asia',
    nameBn: 'এশিয়া',
    nameEn: 'Asia',
    description: 'বিশ্বের বৃহত্তম ও সর্বাধিক জনবহুল মহাদেশ; বাংলাদেশ, দক্ষিণ এশিয়া ও মধ্যপ্রাচ্যসহ ৫১টি দেশ ও বিশেষ অঞ্চল।',
  },
  {
    id: 'europe',
    nameBn: 'ইউরোপ',
    nameEn: 'Europe',
    description: 'ঐতিহাসিক সভ্যতা, শিল্প ও জ্ঞানচর্চার কেন্দ্র; ৪৫টি রাষ্ট্র ও অঞ্চল।',
  },
  {
    id: 'africa',
    nameBn: 'আফ্রিকা',
    nameEn: 'Africa',
    description: 'বৈচিত্র্যময় সংস্কৃতি ও প্রকৃতির মহাদেশ; ৫৪টি সার্বভৌম রাষ্ট্র ও ১টি বিশেষ অঞ্চল।',
  },
  {
    id: 'north-america',
    nameBn: 'উত্তর আমেরিকা',
    nameEn: 'North America',
    description: 'উত্তর, মধ্য ও ক্যারিবীয় অঞ্চলসহ ২৩টি সার্বভৌম রাষ্ট্র ও ২টি স্বশাসিত অঞ্চল।',
  },
  {
    id: 'south-america',
    nameBn: 'দক্ষিণ আমেরিকা',
    nameEn: 'South America',
    description: 'আমাজন ও আন্দিজ পর্বতমালা ঘেরা ১২টি সার্বভৌম রাষ্ট্র ও ১টি বৈদেশিক অঞ্চল।',
  },
  {
    id: 'oceania',
    nameBn: 'ওশেনিয়া',
    nameEn: 'Oceania',
    description: 'অস্ট্রেলিয়া, নিউজিল্যান্ড ও প্রশান্ত মহাসাগরীয় দ্বীপরাষ্ট্রসহ ১৪টি সার্বভৌম রাষ্ট্র।',
  },
  {
    id: 'antarctica',
    nameBn: 'অ্যান্টার্কটিকা',
    nameEn: 'Antarctica',
    description: 'দক্ষিণ মেরুর বরফাচ্ছাদিত মহাদেশ ও আন্তর্জাতিক বৈজ্ঞানিক গবেষণা অঞ্চল।',
  },
];

// Detailed regional hierarchies for key global countries
const INDIA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'পশ্চিমবঙ্গ',
    nameEn: 'West Bengal',
    hqCity: 'কলকাতা',
    districts: [
      { nameBn: 'কলকাতা', nameEn: 'Kolkata', cities: ['কলকাতা', 'সল্টলেক'], upazilas: ['আলিপুর', 'বালিগঞ্জ', 'বেহালা', 'শ্যামবাজার'] },
      { nameBn: 'হাওড়া', nameEn: 'Howrah', cities: ['হাওড়া', 'বালি'], upazilas: ['উলুবেড়িয়া', 'সাঁকরাইল', 'ডোমজুড়', 'আমতা'] },
      { nameBn: 'দার্জিলিং', nameEn: 'Darjeeling', cities: ['দার্জিলিং', 'শিলিগুড়ি'], upazilas: ['কার্শিয়াং', 'মিরিক', 'নকশালবাড়ি'] },
      { nameBn: 'মুর্শিদাবাদ', nameEn: 'Murshidabad', cities: ['বহরমপুর', 'লালবাগ'], upazilas: ['জঙ্গিপুর', 'কান্দি', 'ডোমকল'] },
    ],
  },
  {
    nameBn: 'দিল্লি (জাতীয় রাজধানী)',
    nameEn: 'Delhi',
    hqCity: 'নয়াদিল্লি',
    districts: [
      { nameBn: 'নয়াদিল্লি', nameEn: 'New Delhi', cities: ['নয়াদিল্লি', 'পুরান দিল্লি'], upazilas: ['চানক্যপুরী', 'বসন্ত বিহার', 'করোল বাগ'] },
    ],
  },
  {
    nameBn: 'মহারাষ্ট্র',
    nameEn: 'Maharashtra',
    hqCity: 'মুম্বাই',
    districts: [
      { nameBn: 'মুম্বাই', nameEn: 'Mumbai', cities: ['মুম্বাই', 'থানে', 'নভি মুম্বাই'], upazilas: ['আন্ধেরি', 'বোরিভলি', 'কুর্লা'] },
      { nameBn: 'পুনে', nameEn: 'Pune', cities: ['পুনে', 'পিম্পরি-চিঞ্চওয়াড়'], upazilas: ['হাভেলি', 'বারামতি', 'মাওয়াল'] },
    ],
  },
  {
    nameBn: 'তামিলনাড়ু',
    nameEn: 'Tamil Nadu',
    hqCity: 'চেন্নাই',
    districts: [
      { nameBn: 'চেন্নাই', nameEn: 'Chennai', cities: ['চেন্নাই', 'মাদুরাই', 'কোয়েম্বাটুর'], upazilas: ['মাইলাপুর', 'আদিয়ার', 'এগমোর'] },
    ],
  },
  {
    nameBn: 'আসাম ও ত্রিপুরা',
    nameEn: 'Assam & Tripura',
    hqCity: 'গুয়াহাটি',
    districts: [
      { nameBn: 'গুয়াহাটি (কামরূপ)', nameEn: 'Kamrup', cities: ['গুয়াহাটি', 'শিলচর', 'আগরতলা'], upazilas: ['দিসপুর', 'সোনাই', 'সদর ত্রিপুরা'] },
    ],
  },
];

const PAKISTAN_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'পাঞ্জাব',
    nameEn: 'Punjab',
    hqCity: 'লাহোর',
    districts: [
      { nameBn: 'লাহোর', nameEn: 'Lahore', cities: ['লাহোর', 'ফয়সালাবাদ', 'রাওয়ালপিন্ডি', 'মুলতান'], upazilas: ['মডেল টাউন', 'গুলবার্গ', 'ক্যান্ট'] },
    ],
  },
  {
    nameBn: 'সিন্ধু',
    nameEn: 'Sindh',
    hqCity: 'করাচি',
    districts: [
      { nameBn: 'করাচি', nameEn: 'Karachi', cities: ['করাচি', 'হায়দ্রাবাদ'], upazilas: ['ক্লিফটন', 'সদর', 'গুলশান'] },
    ],
  },
  {
    nameBn: 'ইসলামাবাদ রাজধানী অঞ্চল',
    nameEn: 'Islamabad Capital Territory',
    hqCity: 'ইসলামাবাদ',
    districts: [
      { nameBn: 'ইসলামাবাদ', nameEn: 'Islamabad', cities: ['ইসলামাবাদ'], upazilas: ['সেক্টর এফ', 'সেক্টর জি', 'সেক্টর আই'] },
    ],
  },
];

const USA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'নিউ ইয়র্ক রাজ্য',
    nameEn: 'New York',
    hqCity: 'নিউ ইয়র্ক সিটি',
    districts: [
      { nameBn: 'নিউ ইয়র্ক সিটি', nameEn: 'New York City', cities: ['ম্যানহাটন', 'ব্রুকলিন', 'কুইন্স', 'বাফেলো'], upazilas: ['জ্যাকসন হাইটস', 'জ্যামাইকা', 'ব্রঙ্কস'] },
    ],
  },
  {
    nameBn: 'ক্যালিফোর্নিয়া',
    nameEn: 'California',
    hqCity: 'স্যাক্রামেন্টো',
    districts: [
      { nameBn: 'লস অ্যাঞ্জেলেস কাউন্টি', nameEn: 'Los Angeles County', cities: ['লস অ্যাঞ্জেলেস', 'সান ফ্রান্সিসকো', 'সান দিয়েগো', 'সান হোসে'], upazilas: ['পাসাডেনা', 'লং বিচ', 'সিলিকন ভ্যালি'] },
    ],
  },
  {
    nameBn: 'টেক্সাস',
    nameEn: 'Texas',
    hqCity: 'অস্টিন',
    districts: [
      { nameBn: 'হ্যারিস ও ডালাস কাউন্টি', nameEn: 'Harris & Dallas', cities: ['হিউস্টন', 'ডালাস', 'অস্টিন', 'সান আন্তোনিও'], upazilas: ['আরভিং', 'প্ল্যানো', 'সুগার ল্যান্ড'] },
    ],
  },
];

const UK_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'ইংল্যান্ড',
    nameEn: 'England',
    hqCity: 'লন্ডন',
    districts: [
      { nameBn: 'গ্রেটার লন্ডন', nameEn: 'Greater London', cities: ['লন্ডন', 'ম্যানচেস্টার', 'বার্মিংহাম', 'লিভারপুল'], upazilas: ['টাওয়ার হ্যামলেটস', 'ক্যামডেন', 'ওয়েস্টমিনস্টার'] },
    ],
  },
  {
    nameBn: 'স্কটল্যান্ড',
    nameEn: 'Scotland',
    hqCity: 'এডিনবরা',
    districts: [
      { nameBn: 'এডিনবরা ও গ্লাসগো', nameEn: 'Edinburgh & Glasgow', cities: ['এডিনবরা', 'গ্লাসগো', 'অ্যাবারডিন'], upazilas: ['লিথ', 'ওল্ড টাউন'] },
    ],
  },
  {
    nameBn: 'ওয়েলস ও উত্তর আয়ারল্যান্ড',
    nameEn: 'Wales & Northern Ireland',
    hqCity: 'কার্ডিফ',
    districts: [
      { nameBn: 'কার্ডিফ ও বেলফাস্ট', nameEn: 'Cardiff & Belfast', cities: ['কার্ডিফ', 'সোয়ানসি', 'বেলফাস্ট'], upazilas: ['কার্ডিফ বে', 'টাইটানিক কোয়ার্টার'] },
    ],
  },
];

const SAUDI_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'রিয়াদ প্রদেশ',
    nameEn: 'Riyadh Province',
    hqCity: 'রিয়াদ',
    districts: [{ nameBn: 'রিয়াদ', nameEn: 'Riyadh', cities: ['রিয়াদ', 'আল-খারজ'], upazilas: ['ওলাইয়া', 'দিরিয়া'] }],
  },
  {
    nameBn: 'মক্কা প্রদেশ',
    nameEn: 'Makkah Province',
    hqCity: 'মক্কা',
    districts: [{ nameBn: 'মক্কা ও জেদ্দা', nameEn: 'Makkah & Jeddah', cities: ['মক্কা', 'জেদ্দা', 'তায়েফ'], upazilas: ['হারাম এলাকা', 'আল-বালাদ'] }],
  },
  {
    nameBn: 'মদিনা প্রদেশ',
    nameEn: 'Madinah Province',
    hqCity: 'মদিনা',
    districts: [{ nameBn: 'মদিনা', nameEn: 'Madinah', cities: ['মদিনা', 'ইয়ানবু'], upazilas: ['কুবা', 'আল-উলা'] }],
  },
];

const MALAYSIA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'কুয়ালালামপুর ও সেলাঙ্গর',
    nameEn: 'Kuala Lumpur & Selangor',
    hqCity: 'কুয়ালালামপুর',
    districts: [{ nameBn: 'কুয়ালালামপুর', nameEn: 'Kuala Lumpur', cities: ['কুয়ালালামপুর', 'শাহ আলম', 'পেটালিং জায়া', 'পুত্ৰজায়া'], upazilas: ['বুকিত বিনতাং', 'কেএলসিসি', 'সুবং জায়া'] }],
  },
  {
    nameBn: 'পেনাং ও জোহর',
    nameEn: 'Penang & Johor',
    hqCity: 'জর্জ টাউন',
    districts: [{ nameBn: 'জর্জ টাউন ও জোহর বাহরু', nameEn: 'George Town & Johor', cities: ['জর্জ টাউন', 'জোহর বাহরু', 'মালাক্কা'], upazilas: ['বাটারওয়ার্থ', 'ইস্কান্দার'] }],
  },
];

const JAPAN_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'কান্তো অঞ্চল',
    nameEn: 'Kanto Region',
    hqCity: 'টোকিও',
    districts: [{ nameBn: 'টোকিও ও ইয়োকোহামা', nameEn: 'Tokyo & Yokohama', cities: ['টোকিও', 'ইয়োকোহামা', 'চিবা'], upazilas: ['শিবুয়া', 'শিনজুকু', 'আসাকুসা'] }],
  },
  {
    nameBn: 'কানসাই অঞ্চল',
    nameEn: 'Kansai Region',
    hqCity: 'ওসাকা',
    districts: [{ nameBn: 'ওসাকা ও কিয়োটো', nameEn: 'Osaka & Kyoto', cities: ['ওসাকা', 'কিয়োটো', 'কোবে'], upazilas: ['নাম্বা', 'উমেদা', 'গিয়ন'] }],
  },
];

const CANADA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'অন্টারিও',
    nameEn: 'Ontario',
    hqCity: 'টরন্টো',
    districts: [{ nameBn: 'টরন্টো ও অটোয়া', nameEn: 'Toronto & Ottawa', cities: ['টরন্টো', 'অটোয়া', 'মিসিসাগা'], upazilas: ['ড্যানফোর্থ', 'স্কারবরো', 'নর্থ ইয়র্ক'] }],
  },
  {
    nameBn: 'কুইবেক ও ব্রিটিশ কলাম্বিয়া',
    nameEn: 'Quebec & British Columbia',
    hqCity: 'মন্ট্রিয়াল',
    districts: [{ nameBn: 'মন্ট্রিয়াল ও ভ্যাঙ্কুভার', nameEn: 'Montreal & Vancouver', cities: ['মন্ট্রিয়াল', 'ভ্যাঙ্কুভার', 'ক্যালগারি'], upazilas: ['ডাউনটাউন', 'বার্নাবি'] }],
  },
];

const AUSTRALIA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'নিউ সাউথ ওয়েলস',
    nameEn: 'New South Wales',
    hqCity: 'সিডনি',
    districts: [{ nameBn: 'সিডনি', nameEn: 'Sydney', cities: ['সিডনি', 'নিউক্যাসল', 'ওলংগং'], upazilas: ['লাকেম্বা', 'প্যারামাটা', 'ক্যানবেরা'] }],
  },
  {
    nameBn: 'ভিক্টোরিয়া ও কুইন্সল্যান্ড',
    nameEn: 'Victoria & Queensland',
    hqCity: 'মেলবোর্ন',
    districts: [{ nameBn: 'মেলবোর্ন ও ব্রিসবেন', nameEn: 'Melbourne & Brisbane', cities: ['মেলবোর্ন', 'ব্রিসবেন', 'পার্থ', 'অ্যাডিলেড'], upazilas: ['সাউথব্যাংক', 'গোল্ড কোস্ট'] }],
  },
];

const ANTARCTICA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'আন্তর্জাতিক গবেষণা অঞ্চল',
    nameEn: 'International Research Stations',
    hqCity: 'ম্যাকমার্ডো স্টেশন',
    districts: [
      { nameBn: 'প্রধান গবেষণা কেন্দ্রসমূহ', nameEn: 'Major Stations', cities: ['ম্যাকমার্ডো স্টেশন', 'আমুন্ডসেন-স্কট স্টেশন', 'ভস্তক স্টেশন', 'ভারতী স্টেশন', 'মৈত্রী স্টেশন'], upazilas: ['রস দ্বীপ', 'দক্ষিণ মেরু অঞ্চল', 'কুইন মড ল্যান্ড'] },
    ],
  },
];

const CHINA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'বেইজিং ও সাংহাই পৌর অঞ্চল',
    nameEn: 'Beijing & Shanghai',
    hqCity: 'বেইজিং',
    districts: [
      { nameBn: 'বেইজিং', nameEn: 'Beijing', cities: ['বেইজিং', 'তিয়ানজিন'], upazilas: ['চাওয়ায়াং', 'হাইদিয়ান', 'ডংচেং'] },
      { nameBn: 'সাংহাই', nameEn: 'Shanghai', cities: ['সাংহাই', 'সুঝো'], upazilas: ['পুডং', 'হুয়াংপু'] },
    ],
  },
  {
    nameBn: 'গুয়াংডং প্রদেশ',
    nameEn: 'Guangdong Province',
    hqCity: 'গুয়াংজু',
    districts: [{ nameBn: 'গুয়াংজু ও শেনজেন', nameEn: 'Guangzhou & Shenzhen', cities: ['গুয়াংজু', 'শেনজেন', 'ডংগুয়ান'], upazilas: ['তিয়ানহে', 'নানশান'] }],
  },
  {
    nameBn: 'সিচুয়ান ও ইউনান',
    nameEn: 'Sichuan & Yunnan',
    hqCity: 'চেংদু',
    districts: [{ nameBn: 'চেংদু ও কুনমিং', nameEn: 'Chengdu & Kunming', cities: ['চেংদু', 'কুনমিং'], upazilas: ['জিনজিয়াং', 'উহু'] }],
  },
];

const NEPAL_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'বাগমতী প্রদেশ',
    nameEn: 'Bagmati Province',
    hqCity: 'কাঠমান্ডু',
    districts: [{ nameBn: 'কাঠমান্ডু উপত্যকা', nameEn: 'Kathmandu Valley', cities: ['কাঠমান্ডু', 'ললিতপুর', 'ভক্তপুর'], upazilas: ['থামেল', 'পাটান'] }],
  },
  {
    nameBn: 'গণ্ডকী প্রদেশ',
    nameEn: 'Gandaki Province',
    hqCity: 'পোখারা',
    districts: [{ nameBn: 'কাস্কি', nameEn: 'Kaski', cities: ['পোখারা'], upazilas: ['লেকসাইড', 'সারংকোট'] }],
  },
];

const SRI_LANKA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'পশ্চিম প্রদেশ',
    nameEn: 'Western Province',
    hqCity: 'কলম্বো',
    districts: [{ nameBn: 'কলম্বো', nameEn: 'Colombo', cities: ['কলম্বো', 'শ্রী জয়বর্ধনেপুরা কোট্টে', 'নেগোম্বো'], upazilas: ['ফোর্ট', 'দেহিওয়ালা'] }],
  },
  {
    nameBn: 'মধ্য ও দক্ষিণ প্রদেশ',
    nameEn: 'Central & Southern',
    hqCity: 'ক্যান্ডি',
    districts: [{ nameBn: 'ক্যান্ডি ও গল', nameEn: 'Kandy & Galle', cities: ['ক্যান্ডি', 'গল'], upazilas: ['পেরাডেনিয়া', 'হিক্কাডুয়া'] }],
  },
];

const THAILAND_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'ব্যাংকক ও মধ্য অঞ্চল',
    nameEn: 'Bangkok Metropolitan',
    hqCity: 'ব্যাংকক',
    districts: [{ nameBn: 'ব্যাংকক', nameEn: 'Bangkok', cities: ['ব্যাংকক', 'আয়ুথায়া'], upazilas: ['সুকুমভিট', 'সিলোম', 'পাতুমিয়ান'] }],
  },
  {
    nameBn: 'উত্তর ও দক্ষিণ অঞ্চল',
    nameEn: 'Northern & Southern',
    hqCity: 'চিয়াং মাই',
    districts: [{ nameBn: 'চিয়াং মাই ও ফুকেট', nameEn: 'Chiang Mai & Phuket', cities: ['চিয়াং মাই', 'ফুকেট', 'ক্রাবি'], upazilas: ['পাতং', 'নিম্মান'] }],
  },
];

const INDONESIA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'জাভা দ্বীপ',
    nameEn: 'Java',
    hqCity: 'জাকার্তা',
    districts: [{ nameBn: 'জাকার্তা ও বান্দুং', nameEn: 'Jakarta & Bandung', cities: ['জাকার্তা', 'বান্দুং', 'সুরাবায়া', 'যোগিয়াকার্তা'], upazilas: ['মেনটেং', 'মালিওবোরো'] }],
  },
  {
    nameBn: 'বালি প্রদেশ',
    nameEn: 'Bali',
    hqCity: 'ডেনপাসার',
    districts: [{ nameBn: 'বালি', nameEn: 'Bali', cities: ['ডেনপাসার', 'উবুদ', 'কুটা'], upazilas: ['সেমিনিয়াক', 'উলুওয়াতু'] }],
  },
];

const UAE_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'আবুধাবি ও দুবাই আমিরাত',
    nameEn: 'Abu Dhabi & Dubai',
    hqCity: 'আবুধাবি',
    districts: [
      { nameBn: 'আবুধাবি', nameEn: 'Abu Dhabi', cities: ['আবুধাবি', 'আল আইন'], upazilas: ['করনিশ', 'ইয়াস দ্বীপ'] },
      { nameBn: 'দুবাই', nameEn: 'Dubai', cities: ['দুবাই'], upazilas: ['দেইরা', 'বার দুবাই', 'দুবাই মারিনা'] },
    ],
  },
  {
    nameBn: 'শারজাহ ও উত্তর আমিরাতসমূহ',
    nameEn: 'Sharjah & Northern Emirates',
    hqCity: 'শারজাহ',
    districts: [{ nameBn: 'শারজাহ ও আজমান', nameEn: 'Sharjah & Ajman', cities: ['শারজাহ', 'আজমান', 'রাস আল খাইমাহ'], upazilas: ['আল নাহদা', 'আল মাজাজ'] }],
  },
];

const TURKEY_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'মারমারা ও আনাতোলিয়া',
    nameEn: 'Marmara & Anatolia',
    hqCity: 'আঙ্কারা',
    districts: [
      { nameBn: 'ইস্তানবুল', nameEn: 'Istanbul', cities: ['ইস্তানবুল', 'বুরসা'], upazilas: ['ফাতেহ', 'বেইওগলু', 'কাদিকয়'] },
      { nameBn: 'আঙ্কারা', nameEn: 'Ankara', cities: ['আঙ্কারা'], upazilas: ['চানকায়া', 'উলুস'] },
    ],
  },
];

const GERMANY_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'বার্লিন ও বাভারিয়া',
    nameEn: 'Berlin & Bavaria',
    hqCity: 'বার্লিন',
    districts: [
      { nameBn: 'বার্লিন', nameEn: 'Berlin', cities: ['বার্লিন', 'পটসডাম'], upazilas: ['মিত্তে', 'ক্রয়ৎসবুর্গ', 'শার্লটেনবুর্গ'] },
      { nameBn: 'বাভারিয়া', nameEn: 'Bavaria', cities: ['মিউনিখ', 'নুরেমবার্গ'], upazilas: ['অল্টস্টাড', 'শোয়াবিং'] },
    ],
  },
  {
    nameBn: 'হেসে ও নর্থ রাইন-ওয়েস্টফালিয়া',
    nameEn: 'Hesse & NRW',
    hqCity: 'ফ্রাঙ্কফুর্ট',
    districts: [{ nameBn: 'ফ্রাঙ্কফুর্ট ও কোলন', nameEn: 'Frankfurt & Cologne', cities: ['ফ্রাঙ্কফুর্ট', 'কোলন', 'ডুসেলডর্ফ', 'হামবুর্গ'], upazilas: ['ব্যাঙ্কেনভিয়েরটেল', 'ইনেনস্টাড'] }],
  },
];

const FRANCE_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'ইল-দ্য-ফ্রঁস',
    nameEn: 'Île-de-France',
    hqCity: 'প্যারিস',
    districts: [{ nameBn: 'প্যারিস', nameEn: 'Paris', cities: ['প্যারিস', 'ভার্সাই'], upazilas: ['লুভর', 'মঁমার্ত্র', 'লাতিন কোয়ার্টার'] }],
  },
  {
    nameBn: 'দক্ষিণ ও পূর্ব ফ্রান্স',
    nameEn: 'Provence & Auvergne-Rhône-Alpes',
    hqCity: 'লিওঁ',
    districts: [{ nameBn: 'লিওঁ ও মার্সেই', nameEn: 'Lyon & Marseille', cities: ['লিওঁ', 'মার্সেই', 'নিস', 'তুলুজ'], upazilas: ['ভ্যু পোর্ট', 'প্রেসকুইল'] }],
  },
];

const ITALY_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'লাৎসিও ও লোম্বার্দি',
    nameEn: 'Lazio & Lombardy',
    hqCity: 'রোম',
    districts: [
      { nameBn: 'রোম', nameEn: 'Rome', cities: ['রোম', 'নেপলস'], upazilas: ['ত্রাস্তেভেরে', 'সেন্ত্রো স্তোরিকো'] },
      { nameBn: 'মিলান ও ভেনেতো', nameEn: 'Milan & Veneto', cities: ['মিলান', 'ভেনিস', 'ফ্লোরেন্স'], upazilas: ['ব্রেরা', 'সান মার্কো'] },
    ],
  },
];

const SPAIN_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'মাদ্রিদ ও কাতালোনিয়া',
    nameEn: 'Madrid & Catalonia',
    hqCity: 'মাদ্রিদ',
    districts: [
      { nameBn: 'মাদ্রিদ', nameEn: 'Madrid', cities: ['মাদ্রিদ', 'টলেডো'], upazilas: ['সালামানকা', 'রেতিরো'] },
      { nameBn: 'বার্সেলোনা', nameEn: 'Barcelona', cities: ['বার্সেলোনা', 'সেভিয়া', 'ভ্যালেন্সিয়া'], upazilas: ['এশামপ্লে', 'গোথিক কোয়ার্টার'] },
    ],
  },
];

const RUSSIA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'মস্কো ও সেন্ট পিটার্সবার্গ',
    nameEn: 'Moscow & St. Petersburg',
    hqCity: 'মস্কো',
    districts: [{ nameBn: 'মস্কো', nameEn: 'Moscow', cities: ['মস্কো', 'সেন্ট পিটার্সবার্গ', 'কাজান'], upazilas: ['আরবাত', 'নেভস্কি প্রস্পেক্ট'] }],
  },
];

const EGYPT_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'কায়রো ও নীল বদ্বীপ',
    nameEn: 'Cairo & Nile Delta',
    hqCity: 'কায়রো',
    districts: [{ nameBn: 'কায়রো ও গিজা', nameEn: 'Cairo & Giza', cities: ['কায়রো', 'গিজা', 'আলেকজান্দ্রিয়া', 'লুক্সর'], upazilas: ['জামালেক', 'আল-আজহার এলাকা'] }],
  },
];

const SOUTH_AFRICA_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'গাউটেং ও ওয়েস্টার্ন কেপ',
    nameEn: 'Gauteng & Western Cape',
    hqCity: 'প্রিটোরিয়া',
    districts: [{ nameBn: 'কেপ টাউন ও জোহানেসবার্গ', nameEn: 'Cape Town & Johannesburg', cities: ['প্রিটোরিয়া', 'জোহানেসবার্গ', 'কেপ টাউন', 'ডারবান'], upazilas: ['স্যান্ডটন', 'ওয়াটারফ্রন্ট'] }],
  },
];

const BRAZIL_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'দক্ষিণ-পূর্ব ও মধ্য-পশ্চিম অঞ্চল',
    nameEn: 'Southeast & Center-West',
    hqCity: 'ব্রাসিলিয়া',
    districts: [{ nameBn: 'সাও পাওলো ও রিও', nameEn: 'São Paulo & Rio', cities: ['ব্রাসিলিয়া', 'সাও পাওলো', 'রিও ডি জেনিরো', 'সালভাদর'], upazilas: ['কোপাকাবানা', 'ইপানেমা', 'পাউলিস্তা'] }],
  },
];

const NEW_ZEALAND_DIVISIONS: AdminDivision[] = [
  {
    nameBn: 'উত্তর ও দক্ষিণ দ্বীপ',
    nameEn: 'North & South Island',
    hqCity: 'ওয়েলিংটন',
    districts: [{ nameBn: 'অকল্যান্ড ও ওয়েলিংটন', nameEn: 'Auckland & Wellington', cities: ['অকল্যান্ড', 'ওয়েলিংটন', 'ক্রাইস্টচার্চ', 'কুইন্সটাউন'], upazilas: ['সিবিডি', 'পর্নসনবি'] }],
  },
];

type CountryTuple = [
  iso: string,
  continentId: string,
  nameBn: string,
  nameEn: string,
  capitalBn: string,
  capitalEn: string,
  cities?: string[],
  divisions?: AdminDivision[],
];

/**
 * Complete World Geographic Index across 7 Continents:
 * 193 UN Member States + 2 UN Observer States (PS, VA) + 9 Special / Autonomous Regions = 204 entries
 * Asia: 51 | Europe: 45 | Africa: 55 | North America: 25 | South America: 13 | Oceania: 14 | Antarctica: 1
 */
const COUNTRY_TUPLES: CountryTuple[] = [
  // ===================== ASIA (51) =====================
  ['BD', 'asia', 'বাংলাদেশ', 'Bangladesh', 'ঢাকা', 'Dhaka', ['ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'সিলেট', 'রংপুর', 'ময়মনসিংহ'], BANGLADESH_DIVISIONS],
  ['IN', 'asia', 'ভারত', 'India', 'নয়াদিল্লি', 'New Delhi', ['নয়াদিল্লি', 'কলকাতা', 'মুম্বাই', 'চেন্নাই', 'বেঙ্গালুরু', 'হায়দ্রাবাদ'], INDIA_DIVISIONS],
  ['PK', 'asia', 'পাকিস্তান', 'Pakistan', 'ইসলামাবাদ', 'Islamabad', ['ইসলামাবাদ', 'করাচি', 'লাহোর', 'পেশোয়ার'], PAKISTAN_DIVISIONS],
  ['NP', 'asia', 'নেপাল', 'Nepal', 'কাঠমান্ডু', 'Kathmandu', ['কাঠমান্ডু', 'পোখারা', 'ললিতপুর', 'বিরাটনগর'], NEPAL_DIVISIONS],
  ['BT', 'asia', 'ভুটান', 'Bhutan', 'থিম্পু', 'Thimphu', ['থিম্পু', 'পারো', 'ফুয়েনশোলিং']],
  ['LK', 'asia', 'শ্রীলঙ্কা', 'Sri Lanka', 'শ্রী জয়বর্ধনেপুরা কোট্টে', 'Sri Jayawardenepura Kotte', ['কলম্বো', 'ক্যান্ডি', 'গল'], SRI_LANKA_DIVISIONS],
  ['MV', 'asia', 'মালদ্বীপ', 'Maldives', 'মালে', 'Malé', ['মালে', 'আদ্দু সিটি']],
  ['AF', 'asia', 'আফগানিস্তান', 'Afghanistan', 'কাবুল', 'Kabul', ['কাবুল', 'কান্দাহার', 'হেরাত', 'মাজার-ই-শরিফ']],
  ['MM', 'asia', 'মিয়ানমার', 'Myanmar', 'নেপিডো', 'Naypyidaw', ['নেপিডো', 'ইয়াঙ্গুন', 'মান্দালয়']],
  ['CN', 'asia', 'চীন', 'China', 'বেইজিং', 'Beijing', ['বেইজিং', 'সাংহাই', 'গুয়াংজু', 'শেনজেন', 'চেংদু'], CHINA_DIVISIONS],
  ['HK', 'asia', 'হংকং', 'Hong Kong SAR', 'হংকং', 'Hong Kong', ['ভিক্টোরিয়া সিটি', 'কাউলুন', 'নিউ টেরিটরিজ']],
  ['MO', 'asia', 'ম্যাকাও', 'Macau SAR', 'ম্যাকাও', 'Macau', ['ম্যাকাও উপদ্বীপ', 'তাইপা']],
  ['JP', 'asia', 'জাপান', 'Japan', 'টোকিও', 'Tokyo', ['টোকিও', 'ওসাকা', 'কিয়োটো', 'ইয়োকোহামা'], JAPAN_DIVISIONS],
  ['KR', 'asia', 'দক্ষিণ কোরিয়া', 'South Korea', 'সিউল', 'Seoul', ['সিউল', 'বুসান', 'ইনচন', 'দেগু']],
  ['KP', 'asia', 'উত্তর কোরিয়া', 'North Korea', 'পিয়ংইয়ং', 'Pyongyang', ['পিয়ংইয়ং', 'হামহুং']],
  ['TW', 'asia', 'তাইওয়ান', 'Taiwan', 'তাইপে', 'Taipei', ['তাইপে', 'কাওসিউং', 'তাইচুং']],
  ['MN', 'asia', 'মঙ্গোলিয়া', 'Mongolia', 'উলানবাটর', 'Ulaanbaatar', ['উলানবাটর', 'এরদেনেত']],
  ['MY', 'asia', 'মালয়েশিয়া', 'Malaysia', 'কুয়ালালামপুর', 'Kuala Lumpur', ['কুয়ালালামপুর', 'জর্জ টাউন', 'জোহর বাহরু'], MALAYSIA_DIVISIONS],
  ['SG', 'asia', 'সিঙ্গাপুর', 'Singapore', 'সিঙ্গাপুর সিটি', 'Singapore', ['সিঙ্গাপুর সিটি', 'জুরং', 'ট্যাম্পিনিস']],
  ['TH', 'asia', 'থাইল্যান্ড', 'Thailand', 'ব্যাংকক', 'Bangkok', ['ব্যাংকক', 'চিয়াং মাই', 'ফুকেট', 'পাতায়া'], THAILAND_DIVISIONS],
  ['ID', 'asia', 'ইন্দোনেশিয়া', 'Indonesia', 'জাকার্তা', 'Jakarta', ['জাকার্তা', 'সুরাবায়া', 'বান্দুং', 'বালি'], INDONESIA_DIVISIONS],
  ['PH', 'asia', 'ফিলিপাইন', 'Philippines', 'ম্যানিলা', 'Manila', ['ম্যানিলা', 'কুইজন সিটি', 'সেবু', 'দাভাও']],
  ['VN', 'asia', 'ভিয়েতনাম', 'Vietnam', 'হ্যানয়', 'Hanoi', ['হ্যানয়', 'হো চি মিন সিটি', 'দা নাং']],
  ['KH', 'asia', 'কম্বোডিয়া', 'Cambodia', 'নম পেন', 'Phnom Penh', ['নম পেন', 'সিয়েম রিপ']],
  ['LA', 'asia', 'লাওস', 'Laos', 'ভিয়েনতিয়েন', 'Vientiane', ['ভিয়েনতিয়েন', 'লুয়াং প্রাবাং']],
  ['BN', 'asia', 'ব্রুনাই', 'Brunei', 'বন্দর সেরি বেগাওয়ান', 'Bandar Seri Begawan', ['বন্দর সেরি বেগাওয়ান']],
  ['TL', 'asia', 'পূর্ব তিমুর', 'Timor-Leste', 'দিলি', 'Dili', ['দিলি', 'বউকাউ']],
  ['SA', 'asia', 'সৌদি আরব', 'Saudi Arabia', 'রিয়াদ', 'Riyadh', ['রিয়াদ', 'মক্কা', 'মদিনা', 'জেদ্দা', 'দাম্মাম'], SAUDI_DIVISIONS],
  ['AE', 'asia', 'সংযুক্ত আরব আমিরাত', 'United Arab Emirates', 'আবুধাবি', 'Abu Dhabi', ['আবুধাবি', 'দুবাই', 'শারজাহ', 'আজমান'], UAE_DIVISIONS],
  ['QA', 'asia', 'কাতার', 'Qatar', 'দোহা', 'Doha', ['দোহা', 'আল ওয়াকরা', 'আল খোর']],
  ['KW', 'asia', 'কুয়েত', 'Kuwait', 'কুয়েত সিটি', 'Kuwait City', ['কুয়েত সিটি', 'হাওয়াল্লি', 'আহমাদি']],
  ['OM', 'asia', 'ওমান', 'Oman', 'মাস্কাট', 'Muscat', ['মাস্কাট', 'সালালাহ', 'সোহার']],
  ['BH', 'asia', 'বাহরাইন', 'Bahrain', 'মানামা', 'Manama', ['মানামা', 'মুহাররাক', 'রিফা']],
  ['TR', 'asia', 'তুরস্ক', 'Turkey', 'আঙ্কারা', 'Ankara', ['আঙ্কারা', 'ইস্তানবুল', 'ইজমির', 'আন্তালিয়া'], TURKEY_DIVISIONS],
  ['IR', 'asia', 'ইরান', 'Iran', 'তেহরান', 'Tehran', ['তেহরান', 'মাশহাদ', 'ইসফাহান', 'শিরাজ']],
  ['IQ', 'asia', 'ইরাক', 'Iraq', 'বাগদাদ', 'Baghdad', ['বাগদাদ', 'বসরা', 'এরবিল', 'মসুল']],
  ['SY', 'asia', 'সিরিয়া', 'Syria', 'দামেস্ক', 'Damascus', ['দামেস্ক', 'আলেপ্পো', 'হোমস']],
  ['JO', 'asia', 'জর্ডান', 'Jordan', 'আম্মান', 'Amman', ['আম্মান', 'আকাবা', 'ইরবিদ']],
  ['LB', 'asia', 'লেবানন', 'Lebanon', 'বৈরুত', 'Beirut', ['বৈরুত', 'ত্রিপোলি', 'সাইদা']],
  ['IL', 'asia', 'ইসরায়েল', 'Israel', 'জেরুজালেম', 'Jerusalem', ['তেল আবিব', 'হাইফা']],
  ['PS', 'asia', 'ফিলিস্তিন', 'Palestine', 'জেরুজালেম / রামাল্লা', 'Ramallah', ['রামাল্লা', 'গাজা', 'নাবলুস', 'হেবরন']],
  ['YE', 'asia', 'ইয়েমেন', 'Yemen', 'সানা', 'Sanaa', ['সানা', 'এডেন', 'তাইজ']],
  ['KZ', 'asia', 'কাজাখস্তান', 'Kazakhstan', 'আস্তানা', 'Astana', ['আস্তানা', 'আলমাটি']],
  ['UZ', 'asia', 'উজবেকিস্তান', 'Uzbekistan', 'তাশখন্দ', 'Tashkent', ['তাশখন্দ', 'সমরকন্দ', 'বুখারা']],
  ['TM', 'asia', 'তুর্কমেনিস্তান', 'Turkmenistan', 'আশগাবাত', 'Ashgabat', ['আশগাবাত']],
  ['KG', 'asia', 'কিরগিজস্তান', 'Kyrgyzstan', 'বিশকেক', 'Bishkek', ['বিশকেক', 'ওশ']],
  ['TJ', 'asia', 'তাজিকিস্তান', 'Tajikistan', 'দুশানবে', 'Dushanbe', ['দুশানবে', 'খুজান্দ']],
  ['GE', 'asia', 'জর্জিয়া', 'Georgia', 'তিবিলিসি', 'Tbilisi', ['তিবিলিসি', 'বাতুমি']],
  ['AM', 'asia', 'আর্মেনিয়া', 'Armenia', 'ইয়েরেভান', 'Yerevan', ['ইয়েরেভান']],
  ['AZ', 'asia', 'আজারবাইজান', 'Azerbaijan', 'বাকু', 'Baku', ['বাকু', 'গানজা']],
  ['CY', 'asia', 'সাইপ্রাস', 'Cyprus', 'নিকোসিয়া', 'Nicosia', ['নিকোসিয়া', 'লিমাসোল']],

  // ===================== EUROPE (45) =====================
  ['GB', 'europe', 'যুক্তরাজ্য', 'United Kingdom', 'লন্ডন', 'London', ['লন্ডন', 'ম্যানচেস্টার', 'বার্মিংহাম', 'এডিনবরা'], UK_DIVISIONS],
  ['DE', 'europe', 'জার্মানি', 'Germany', 'বার্লিন', 'Berlin', ['বার্লিন', 'মিউনিখ', 'হামবুর্গ', 'ফ্রাঙ্কফুর্ট', 'কোলন'], GERMANY_DIVISIONS],
  ['FR', 'europe', 'ফ্রান্স', 'France', 'প্যারিস', 'Paris', ['প্যারিস', 'লিওঁ', 'মার্সেই', 'তুলুজ'], FRANCE_DIVISIONS],
  ['IT', 'europe', 'ইতালি', 'Italy', 'রোম', 'Rome', ['রোম', 'মিলান', 'ভেনিস', 'ফ্লোরেন্স', 'নেপলস'], ITALY_DIVISIONS],
  ['ES', 'europe', 'স্পেন', 'Spain', 'মাদ্রিদ', 'Madrid', ['মাদ্রিদ', 'বার্সেলোনা', 'সেভিয়া', 'ভ্যালেন্সিয়া'], SPAIN_DIVISIONS],
  ['PT', 'europe', 'পর্তুগাল', 'Portugal', 'লিসবন', 'Lisbon', ['লিসবন', 'পোর্তো']],
  ['NL', 'europe', 'নেদারল্যান্ডস', 'Netherlands', 'আমস্টারডাম', 'Amsterdam', ['আমস্টারডাম', 'রটারডাম', 'হেগ']],
  ['BE', 'europe', 'বেলজিয়াম', 'Belgium', 'ব্রাসেলস', 'Brussels', ['ব্রাসেলস', 'অ্যান্টওয়ার্প', 'ঘেন্ট']],
  ['LU', 'europe', 'লুক্সেমবার্গ', 'Luxembourg', 'লুক্সেমবার্গ সিটি', 'Luxembourg', ['লুক্সেমবার্গ সিটি']],
  ['CH', 'europe', 'সুইজারল্যান্ড', 'Switzerland', 'বার্ন', 'Bern', ['বার্ন', 'জুরিখ', 'জেনেভা', 'বাসেল']],
  ['AT', 'europe', 'অস্ট্রিয়া', 'Austria', 'ভিয়েনা', 'Vienna', ['ভিয়েনা', 'সালজবুর্গ', 'গ্রাজ']],
  ['IE', 'europe', 'আয়ারল্যান্ড', 'Ireland', 'ডাবলিন', 'Dublin', ['ডাবলিন', 'কর্ক']],
  ['SE', 'europe', 'সুইডেন', 'Sweden', 'স্টকহোম', 'Stockholm', ['স্টকহোম', 'গোথেনবার্গ', 'মালমো']],
  ['NO', 'europe', 'নরওয়ে', 'Norway', 'অসলো', 'Oslo', ['অসলো', 'বার্গেন']],
  ['DK', 'europe', 'ডেনমার্ক', 'Denmark', 'কোপেনহেগেন', 'Copenhagen', ['কোপেনহেগেন', 'আরহাস']],
  ['FI', 'europe', 'ফিনল্যান্ড', 'Finland', 'হেলসিঙ্কি', 'Helsinki', ['হেলসিঙ্কি', 'ট্যাম্পেরে']],
  ['IS', 'europe', 'আইসল্যান্ড', 'Iceland', 'রেইকিয়াভিক', 'Reykjavík', ['রেইকিয়াভিক']],
  ['PL', 'europe', 'পোল্যান্ড', 'Poland', 'ওয়ারশ', 'Warsaw', ['ওয়ারশ', 'ক্রাকাও', 'গদানস্ক']],
  ['CZ', 'europe', 'চেক প্রজাতন্ত্র', 'Czechia', 'প্রাগ', 'Prague', ['প্রাগ', 'ব্রনো']],
  ['SK', 'europe', 'স্লোভাকিয়া', 'Slovakia', 'ব্রাতিস্লাভা', 'Bratislava', ['ব্রাতিস্লাভা']],
  ['HU', 'europe', 'হাঙ্গেরি', 'Hungary', 'বুদাপেস্ট', 'Budapest', ['বুদাপেস্ট', 'ডেব্রেসেন']],
  ['RO', 'europe', 'রোমানিয়া', 'Romania', 'বুখারেস্ট', 'Bucharest', ['বুখারেস্ট', 'ক্লুজ']],
  ['BG', 'europe', 'বুলগেরিয়া', 'Bulgaria', 'সোফিয়া', 'Sofia', ['সোফিয়া', 'প্লোভদিভ']],
  ['GR', 'europe', 'গ্রিস', 'Greece', 'এথেন্স', 'Athens', ['এথেন্স', 'থেসালোনিকি']],
  ['RU', 'europe', 'রাশিয়া', 'Russia', 'মস্কো', 'Moscow', ['মস্কো', 'সেন্ট পিটার্সবার্গ', 'কাজান', 'নভোসিবির্স্ক'], RUSSIA_DIVISIONS],
  ['UA', 'europe', 'ইউক্রেন', 'Ukraine', 'কিভ', 'Kyiv', ['কিভ', 'লভিভ', 'ওডেসা']],
  ['BY', 'europe', 'বেলারুশ', 'Belarus', 'মিনস্ক', 'Minsk', ['মিনস্ক']],
  ['MD', 'europe', 'মলদোভা', 'Moldova', 'কিশিনাউ', 'Chișinău', ['কিশিনাউ']],
  ['EE', 'europe', 'এস্তোনিয়া', 'Estonia', 'তাল্লিন', 'Tallinn', ['তাল্লিন']],
  ['LV', 'europe', 'লাতভিয়া', 'Latvia', 'রিগা', 'Riga', ['রিগা']],
  ['LT', 'europe', 'লিথুয়ানিয়া', 'Lithuania', 'ভিলনিয়াস', 'Vilnius', ['ভিলনিয়াস']],
  ['HR', 'europe', 'ক্রোয়েশিয়া', 'Croatia', 'জাগরেব', 'Zagreb', ['জাগরেব', 'স্প্লিট']],
  ['SI', 'europe', 'স্লোভেনিয়া', 'Slovenia', 'লিউব্লিয়ানা', 'Ljubljana', ['লিউব্লিয়ানা']],
  ['RS', 'europe', 'সার্বিয়া', 'Serbia', 'বেলগ্রেড', 'Belgrade', ['বেলগ্রেড']],
  ['BA', 'europe', 'বসনিয়া ও হার্জেগোভিনা', 'Bosnia and Herzegovina', 'সারায়েভো', 'Sarajevo', ['সারায়েভো']],
  ['ME', 'europe', 'মন্টিনিগ্রো', 'Montenegro', 'পডগোরিকা', 'Podgorica', ['পডগোরিকা']],
  ['MK', 'europe', 'উত্তর মেসিডোনিয়া', 'North Macedonia', 'স্কোপিয়ে', 'Skopje', ['স্কোপিয়ে']],
  ['AL', 'europe', 'আলবেনিয়া', 'Albania', 'তিরানা', 'Tirana', ['তিরানা']],
  ['XK', 'europe', 'কসোভো', 'Kosovo', 'প্রিস্টিনা', 'Pristina', ['প্রিস্টিনা']],
  ['MT', 'europe', 'মাল্টা', 'Malta', 'ভ্যালেটা', 'Valletta', ['ভ্যালেটা']],
  ['AD', 'europe', 'অ্যান্ডোরা', 'Andorra', 'অ্যান্ডোরা লা ভেলা', 'Andorra la Vella', ['অ্যান্ডোরা লা ভেলা']],
  ['MC', 'europe', 'মোনাকো', 'Monaco', 'মোনাকো', 'Monaco', ['মোনাকো']],
  ['SM', 'europe', 'সান মারিনো', 'San Marino', 'সান মারিনো', 'San Marino', ['সান মারিনো']],
  ['LI', 'europe', 'লিচেনস্টাইন', 'Liechtenstein', 'ভাদুজ', 'Vaduz', ['ভাদুজ']],
  ['VA', 'europe', 'ভ্যাটিকান সিটি', 'Vatican City', 'ভ্যাটিকান সিটি', 'Vatican City', ['ভ্যাটিকান সিটি']],

  // ===================== AFRICA (55) =====================
  ['EG', 'africa', 'মিসর', 'Egypt', 'কায়রো', 'Cairo', ['কায়রো', 'আলেকজান্দ্রিয়া', 'গিজা', 'লুক্সর'], EGYPT_DIVISIONS],
  ['DZ', 'africa', 'আলজেরিয়া', 'Algeria', 'আলজিয়ার্স', 'Algiers', ['আলজিয়ার্স', 'ওরান']],
  ['MA', 'africa', 'মরক্কো', 'Morocco', 'রাবাত', 'Rabat', ['রাবাত', 'কাসাব্লাঙ্কা', 'মারাকেশ', 'ফেজ']],
  ['TN', 'africa', 'তিউনিসিয়া', 'Tunisia', 'তিউনিস', 'Tunis', ['তিউনিস', 'সফ্যাক্স']],
  ['LY', 'africa', 'লিবিয়া', 'Libya', 'ত্রিপোলি', 'Tripoli', ['ত্রিপোলি', 'বেনগাজি']],
  ['SD', 'africa', 'সুদান', 'Sudan', 'খার্তুম', 'Khartoum', ['খার্তুম', 'ওমদুরমান']],
  ['SS', 'africa', 'দক্ষিণ সুদান', 'South Sudan', 'জুবা', 'Juba', ['জুবা']],
  ['NG', 'africa', 'নাইজেরিয়া', 'Nigeria', 'আবুজা', 'Abuja', ['আবুজা', 'লাগোস', 'কানো']],
  ['ZA', 'africa', 'দক্ষিণ আফ্রিকা', 'South Africa', 'প্রিটোরিয়া', 'Pretoria', ['কেপ টাউন', 'জোহানেসবার্গ', 'ডারবান'], SOUTH_AFRICA_DIVISIONS],
  ['KE', 'africa', 'কেনিয়া', 'Kenya', 'নাইরোবি', 'Nairobi', ['নাইরোবি', 'মোম্বাসা']],
  ['ET', 'africa', 'ইথিওপিয়া', 'Ethiopia', 'আদ্দিস আবাবা', 'Addis Ababa', ['আদ্দিস আবাবা']],
  ['TZ', 'africa', 'তানজানিয়া', 'Tanzania', 'ডোডোমা', 'Dodoma', ['দার এস সালাম', 'জানজিবার']],
  ['UG', 'africa', 'উগান্ডা', 'Uganda', 'কাম্পালা', 'Kampala', ['কাম্পালা']],
  ['GH', 'africa', 'ঘানা', 'Ghana', 'আক্রা', 'Accra', ['আক্রা', 'কুমাসি']],
  ['SN', 'africa', 'সেনেগাল', 'Senegal', 'ডাকার', 'Dakar', ['ডাকার']],
  ['CI', 'africa', 'আইভরি কোস্ট', 'Côte d’Ivoire', 'ইয়ামুসুক্রো', 'Yamoussoukro', ['আবিদজান']],
  ['CM', 'africa', 'ক্যামেরুন', 'Cameroon', 'ইয়াউন্ডে', 'Yaoundé', ['দুয়ালা']],
  ['AO', 'africa', 'অ্যাঙ্গোলা', 'Angola', 'লুয়ান্ডা', 'Luanda', ['লুয়ান্ডা']],
  ['MZ', 'africa', 'মোজাম্বিক', 'Mozambique', 'মাপুতো', 'Maputo', ['মাপুতো']],
  ['ZW', 'africa', 'জিম্বাবুয়ে', 'Zimbabwe', 'হারারে', 'Harare', ['হারারে', 'বুলাওয়ায়ো']],
  ['ZM', 'africa', 'জাম্বিয়া', 'Zambia', 'লুসাকা', 'Lusaka', ['লুসাকা']],
  ['MW', 'africa', 'মালাউই', 'Malawi', 'লিলংওয়ে', 'Lilongwe', ['লিলংওয়ে']],
  ['BW', 'africa', 'বতসোয়ানা', 'Botswana', 'গ্যাবরোন', 'Gaborone', ['গ্যাবরোন']],
  ['NA', 'africa', 'নামিবিয়া', 'Namibia', 'উইন্ডহুক', 'Windhoek', ['উইন্ডহুক']],
  ['MG', 'africa', 'মাদাগাস্কার', 'Madagascar', 'আন্তানানারিভো', 'Antananarivo', ['আন্তানানারিভো']],
  ['MU', 'africa', 'মরিশাস', 'Mauritius', 'পোর্ট লুইস', 'Port Louis', ['পোর্ট লুইস']],
  ['SC', 'africa', 'সেশেলস', 'Seychelles', 'ভিক্টোরিয়া', 'Victoria', ['ভিক্টোরিয়া']],
  ['KM', 'africa', 'কোমোরোস', 'Comoros', 'মোরোনি', 'Moroni', ['মোরোনি']],
  ['SO', 'africa', 'সোমালিয়া', 'Somalia', 'মোগাদিশু', 'Mogadishu', ['মোগাদিশু']],
  ['DJ', 'africa', 'জিবুতি', 'Djibouti', 'জিবুতি সিটি', 'Djibouti', ['জিবুতি সিটি']],
  ['ER', 'africa', 'ইরিত্রিয়া', 'Eritrea', 'আসমারা', 'Asmara', ['আসমারা']],
  ['RW', 'africa', 'রুয়ান্ডা', 'Rwanda', 'কিগালি', 'Kigali', ['কিগালি']],
  ['BI', 'africa', 'বুরুন্ডি', 'Burundi', 'গিতেগা', 'Gitega', ['বুজুমবুরা']],
  ['CD', 'africa', 'কঙ্গো গণতান্ত্রিক প্রজাতন্ত্র', 'DR Congo', 'কিনশাসা', 'Kinshasa', ['কিনশাসা', 'লুবুমবাশি']],
  ['CG', 'africa', 'কঙ্গো প্রজাতন্ত্র', 'Republic of the Congo', 'ব্রাজাভিল', 'Brazzaville', ['ব্রাজাভিল']],
  ['GA', 'africa', 'গ্যাবন', 'Gabon', 'লিব্রেভিল', 'Libreville', ['লিব্রেভিল']],
  ['GQ', 'africa', 'নিরক্ষীয় গিনি', 'Equatorial Guinea', 'মালাবো', 'Malabo', ['মালাবো']],
  ['CF', 'africa', 'মধ্য আফ্রিকান প্রজাতন্ত্র', 'Central African Republic', 'বাঙ্গুই', 'Bangui', ['বাঙ্গুই']],
  ['TD', 'africa', 'চাদ', 'Chad', 'এনজামেনা', 'N’Djamena', ['এনজামেনা']],
  ['NE', 'africa', 'নাইজার', 'Niger', 'নিয়ামে', 'Niamey', ['নিয়ামে']],
  ['ML', 'africa', 'মালি', 'Mali', 'বামাকো', 'Bamako', ['বামাকো', 'টিমবুকটু']],
  ['BF', 'africa', 'বুরকিনা ফাসো', 'Burkina Faso', 'ওয়াগাদুগু', 'Ouagadougou', ['ওয়াগাদুগু']],
  ['MR', 'africa', 'মৌরিতানিয়া', 'Mauritania', 'নুয়াকশট', 'Nouakchott', ['নুয়াকশট']],
  ['GM', 'africa', 'গাম্বিয়া', 'Gambia', 'বানজুল', 'Banjul', ['বানজুল']],
  ['GW', 'africa', 'গিনি-বিসাউ', 'Guinea-Bissau', 'বিসাউ', 'Bissau', ['বিসাউ']],
  ['GN', 'africa', 'গিনি', 'Guinea', 'কোনাক্রি', 'Conakry', ['কোনাক্রি']],
  ['SL', 'africa', 'সিয়েরা লিওন', 'Sierra Leone', 'ফ্রিটাউন', 'Freetown', ['ফ্রিটাউন']],
  ['LR', 'africa', 'লাইবেরিয়া', 'Liberia', 'মনরোভিয়া', 'Monrovia', ['মনরোভিয়া']],
  ['TG', 'africa', 'টোগো', 'Togo', 'লোমে', 'Lomé', ['লোমে']],
  ['BJ', 'africa', 'বেনিন', 'Benin', 'পোর্তো-নোভো', 'Porto-Novo', ['কোটোনু']],
  ['CV', 'africa', 'কেপ ভার্দে', 'Cabo Verde', 'প্রাইয়া', 'Praia', ['প্রাইয়া']],
  ['ST', 'africa', 'সাও তোমে ও প্রিন্সিপে', 'São Tomé and Príncipe', 'সাও তোমে', 'São Tomé', ['সাও তোমে']],
  ['LS', 'africa', 'লেসোথো', 'Lesotho', 'মাসেরু', 'Maseru', ['মাসেরু']],
  ['SZ', 'africa', 'এসওয়াতিনি', 'Eswatini', 'বাবানে', 'Mbabane', ['বাবানে']],
  ['EH', 'africa', 'পশ্চিম সাহারা', 'Western Sahara', 'লায়ুন', 'Laayoune', ['লায়ুন', 'দাখলা']],

  // ===================== NORTH AMERICA (25) =====================
  ['US', 'north-america', 'যুক্তরাষ্ট্র', 'United States', 'ওয়াশিংটন ডি.সি.', 'Washington, D.C.', ['নিউ ইয়র্ক', 'লস অ্যাঞ্জেলেস', 'শিকাগো', 'হিউস্টন', 'সান ফ্রান্সিসকো'], USA_DIVISIONS],
  ['CA', 'north-america', 'কানাডা', 'Canada', 'অটোয়া', 'Ottawa', ['টরন্টো', 'মন্ট্রিয়াল', 'ভ্যাঙ্কুভার', 'ক্যালগারি'], CANADA_DIVISIONS],
  ['MX', 'north-america', 'মেক্সিকো', 'Mexico', 'মেক্সিকো সিটি', 'Mexico City', ['মেক্সিকো সিটি', 'গুয়াদালাহারা', 'মন্টেরি']],
  ['GT', 'north-america', 'গুয়াতেমালা', 'Guatemala', 'গুয়াতেমালা সিটি', 'Guatemala City', ['গুয়াতেমালা সিটি']],
  ['BZ', 'north-america', 'বেলিজ', 'Belize', 'বেলমোপান', 'Belmopan', ['বেলিজ সিটি']],
  ['HN', 'north-america', 'হন্ডুরাস', 'Honduras', 'তেগুসিগালপা', 'Tegucigalpa', ['তেগুসিগালপা']],
  ['SV', 'north-america', 'এল সালভাদর', 'El Salvador', 'সান সালভাদর', 'San Salvador', ['সান সালভাদর']],
  ['NI', 'north-america', 'নিকারাগুয়া', 'Nicaragua', 'মানাগুয়া', 'Managua', ['মানাগুয়া']],
  ['CR', 'north-america', 'কোস্টারিকা', 'Costa Rica', 'সান হোসে', 'San José', ['সান হোসে']],
  ['PA', 'north-america', 'পানামা', 'Panama', 'পানামা সিটি', 'Panama City', ['পানামা সিটি']],
  ['CU', 'north-america', 'কিউবা', 'Cuba', 'হাভানা', 'Havana', ['হাভানা', 'সান্তিয়াগো']],
  ['JM', 'north-america', 'জ্যামাইকা', 'Jamaica', 'কিংস্টন', 'Kingston', ['কিংস্টন']],
  ['HT', 'north-america', 'হাইতি', 'Haiti', 'পোর্ট-অ-প্রিন্স', 'Port-au-Prince', ['পোর্ট-অ-প্রিন্স']],
  ['DO', 'north-america', 'ডোমিনিকান প্রজাতন্ত্র', 'Dominican Republic', 'সান্তো ডোমিঙ্গো', 'Santo Domingo', ['সান্তো ডোমিঙ্গো']],
  ['BS', 'north-america', 'বাহামা', 'Bahamas', 'নাসাউ', 'Nassau', ['নাসাউ']],
  ['BB', 'north-america', 'বার্বাডোস', 'Barbados', 'ব্রিজটাউন', 'Bridgetown', ['ব্রিজটাউন']],
  ['TT', 'north-america', 'ত্রিনিদাদ ও টোবাগো', 'Trinidad and Tobago', 'পোর্ট অব স্পেন', 'Port of Spain', ['পোর্ট অব স্পেন']],
  ['GD', 'north-america', 'গ্রেনাডা', 'Grenada', 'সেন্ট জর্জেস', 'St. George’s', ['সেন্ট জর্জেস']],
  ['LC', 'north-america', 'সেন্ট লুসিয়া', 'Saint Lucia', 'ক্যাস্ট্রিস', 'Castries', ['ক্যাস্ট্রিস']],
  ['VC', 'north-america', 'সেন্ট ভিনসেন্ট ও গ্রেনাডাইনস', 'Saint Vincent and the Grenadines', 'কিংসটাউন', 'Kingstown', ['কিংসটাউন']],
  ['AG', 'north-america', 'অ্যান্টিগুয়া ও বারবুডা', 'Antigua and Barbuda', 'সেন্ট জন্স', 'St. John’s', ['সেন্ট জন্স']],
  ['DM', 'north-america', 'ডোমিনিকা', 'Dominica', 'রোজিও', 'Roseau', ['রোজিও']],
  ['KN', 'north-america', 'সেন্ট কিটস ও নেভিস', 'Saint Kitts and Nevis', 'ব্যাসেটারে', 'Basseterre', ['ব্যাসেটারে']],
  ['GL', 'north-america', 'গ্রিনল্যান্ড', 'Greenland', 'নুক', 'Nuuk', ['নুক', 'ইলুলিসাত']],
  ['PR', 'north-america', 'পুয়ের্তো রিকো', 'Puerto Rico', 'সান হুয়ান', 'San Juan', ['সান হুয়ান', 'পনসে']],

  // ===================== SOUTH AMERICA (13) =====================
  ['BR', 'south-america', 'ব্রাজিল', 'Brazil', 'ব্রাসিলিয়া', 'Brasília', ['ব্রাসিলিয়া', 'সাও পাওলো', 'রিও ডি জেনিরো', 'সালভাদর'], BRAZIL_DIVISIONS],
  ['AR', 'south-america', 'আর্জেন্টিনা', 'Argentina', 'বুয়েনস আইরেস', 'Buenos Aires', ['বুয়েনস আইরেস', 'কর্ডোবা', 'রোসারিও']],
  ['CL', 'south-america', 'চিলি', 'Chile', 'সান্তিয়াগো', 'Santiago', ['সান্তিয়াগো', 'ভালপারাইসো']],
  ['CO', 'south-america', 'কলম্বিয়া', 'Colombia', 'বোগোতা', 'Bogotá', ['বোগোতা', 'মেদেলিন']],
  ['PE', 'south-america', 'পেরু', 'Peru', 'লিমা', 'Lima', ['লিমা', 'কুসকো']],
  ['VE', 'south-america', 'ভেনেজুয়েলা', 'Venezuela', 'কারাকাস', 'Caracas', ['কারাকাস']],
  ['EC', 'south-america', 'ইকুয়েডর', 'Ecuador', 'কুইটো', 'Quito', ['কুইটো', 'গুয়ায়াকিল']],
  ['BO', 'south-america', 'বলিভিয়া', 'Bolivia', 'সুক্রে / লা পাজ', 'Sucre / La Paz', ['লা পাজ', 'সুক্রে']],
  ['PY', 'south-america', 'প্যারাগুয়ে', 'Paraguay', 'আসুনসিওন', 'Asunción', ['আসুনসিওন']],
  ['UY', 'south-america', 'উরুগুয়ে', 'Uruguay', 'মন্টেভিডিও', 'Montevideo', ['মন্টেভিডিও']],
  ['GY', 'south-america', 'গায়ানা', 'Guyana', 'জর্জটাউন', 'Georgetown', ['জর্জটাউন']],
  ['SR', 'south-america', 'সুরিনাম', 'Suriname', 'পারামারিবো', 'Paramaribo', ['পারামারিবো']],
  ['GF', 'south-america', 'ফ্রেঞ্চ গায়ানা', 'French Guiana', 'কায়েন', 'Cayenne', ['কায়েন', 'কুরু']],

  // ===================== OCEANIA (14) =====================
  ['AU', 'oceania', 'অস্ট্রেলিয়া', 'Australia', 'ক্যানবেরা', 'Canberra', ['সিডনি', 'মেলবোর্ন', 'ব্রিসবেন', 'পার্থ', 'অ্যাডিলেড'], AUSTRALIA_DIVISIONS],
  ['NZ', 'oceania', 'নিউজিল্যান্ড', 'New Zealand', 'ওয়েলিংটন', 'Wellington', ['অকল্যান্ড', 'ওয়েলিংটন', 'ক্রাইস্টচার্চ'], NEW_ZEALAND_DIVISIONS],
  ['PG', 'oceania', 'পাপুয়া নিউ গিনি', 'Papua New Guinea', 'পোর্ট মোরেসবি', 'Port Moresby', ['পোর্ট মোরেসবি']],
  ['FJ', 'oceania', 'ফিজি', 'Fiji', 'সুভা', 'Suva', ['সুভা', 'নাদি']],
  ['SB', 'oceania', 'সলোমন দ্বীপপুঞ্জ', 'Solomon Islands', 'হোনিয়ারা', 'Honiara', ['হোনিয়ারা']],
  ['VU', 'oceania', 'ভানুয়াতু', 'Vanuatu', 'পোর্ট ভিলা', 'Port Vila', ['পোর্ট ভিলা']],
  ['WS', 'oceania', 'সামোয়া', 'Samoa', 'আপিয়া', 'Apia', ['আপিয়া']],
  ['TO', 'oceania', 'টোঙ্গা', 'Tonga', 'নুকুয়ালোফা', 'Nukuʻalofa', ['নুকুয়ালোফা']],
  ['KI', 'oceania', 'কিরিবাতি', 'Kiribati', 'তারাওয়া', 'Tarawa', ['তারাওয়া']],
  ['FM', 'oceania', 'মাইক্রোনেশিয়া', 'Micronesia', 'পালিকির', 'Palikir', ['পালিকির']],
  ['MH', 'oceania', 'মার্শাল দ্বীপপুঞ্জ', 'Marshall Islands', 'মাজুরো', 'Majuro', ['মাজুরো']],
  ['PW', 'oceania', 'পালাউ', 'Palau', 'এনগেরুলমুদ', 'Ngerulmud', ['কোরোর']],
  ['NR', 'oceania', 'নাউরু', 'Nauru', 'ইয়ারেন', 'Yaren', ['ইয়ারেন']],
  ['TV', 'oceania', 'টুভালু', 'Tuvalu', 'ফুনাফুটি', 'Funafuti', ['ফুনাফুটি']],

  // ===================== ANTARCTICA (1) =====================
  ['AQ', 'antarctica', 'অ্যান্টার্কটিকা (গবেষণা অঞ্চল)', 'Antarctica Research Region', 'ম্যাকমার্ডো স্টেশন', 'McMurdo Station', ['ম্যাকমার্ডো স্টেশন', 'আমুন্ডসেন-স্কট', 'ভস্তক'], ANTARCTICA_DIVISIONS],
];

const OBSERVER_ISOS = new Set(['PS', 'VA']);
const SPECIAL_REGION_ISOS = new Set(['TW', 'XK', 'HK', 'MO', 'EH', 'GL', 'PR', 'GF', 'AQ']);

function resolveCountryStatus(iso: string): CountryStatus {
  if (OBSERVER_ISOS.has(iso)) return 'observer';
  if (SPECIAL_REGION_ISOS.has(iso)) return 'special_region';
  return 'un_member';
}

export const COUNTRIES: CountryEntry[] = COUNTRY_TUPLES.map(
  ([iso, continentId, nameBn, nameEn, capitalBn, capitalEn, cities, divisions]) => {
    const status = resolveCountryStatus(iso);
    return {
      iso,
      continentId,
      nameBn,
      nameEn,
      capitalBn,
      capitalEn,
      status,
      cities,
      divisions,
      isSpecialRegion: status === 'special_region',
    };
  },
);

export function getCountriesByContinent(continentId: string): CountryEntry[] {
  return COUNTRIES.filter((c) => c.continentId === continentId);
}

export function getWorldStats() {
  const bd = COUNTRIES.find((c) => c.iso === 'BD');
  const bdDivisions = bd?.divisions?.length || 0;
  const bdDistricts = bd?.divisions?.reduce((acc, d) => acc + d.districts.length, 0) || 0;
  const bdUpazilas =
    bd?.divisions?.reduce(
      (acc, d) => acc + d.districts.reduce((da, dist) => da + dist.upazilas.length, 0),
      0,
    ) || 0;
  const bdLocalityCount =
    bd?.divisions?.reduce(
      (acc, d) =>
        acc +
        d.districts.reduce(
          (da, dist) => da + (dist.localities?.reduce((la, g) => la + g.items.length, 0) || 0),
          0,
        ),
      0,
    ) || 0;

  const unMembers = COUNTRIES.filter((c) => c.status === 'un_member').length;
  const observers = COUNTRIES.filter((c) => c.status === 'observer').length;
  const specialRegions = COUNTRIES.filter((c) => c.status === 'special_region').length;

  return {
    continents: CONTINENTS.length,
    countries: COUNTRIES.length,
    totalEntries: COUNTRIES.length,
    unMembers,
    observers,
    specialRegions,
    bdDivisions,
    bdDistricts,
    bdUpazilas,
    bdLocalityCount,
  };
}
