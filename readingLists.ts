export interface ReadingListEntry {
  slug: string;
  titleBn: string;
  kickerBn: string;
  descriptionBn: string;
  postSlugs: string[];
}

/** Curated editorial reading paths (পাঠ-তালিকা / সিরিজ) ordering published articles sequentially */
export const READING_LISTS: ReadingListEntry[] = [
  {
    slug: 'deep-reading-and-media-literacy',
    titleBn: 'গভীর পাঠ, ভাষা ও তথ্য-সচেতনতা',
    kickerBn: 'পাঠ-তালিকা ০১ · পঠন ও মাধ্যম',
    descriptionBn:
      'কার্যকর পাঠপদ্ধতি থেকে শুরু করে গুজব শনাক্তকরণ, ওয়েবে বাংলা টাইপোগ্রাফি এবং ভালো অনুবাদ বই চেনার কৌশল—সচেতন পাঠকের জন্য সাজানো চার পর্বের ধারাবাহিক পাঠ।',
    postSlugs: [
      'effective-reading-and-note-taking-in-bangla',
      'media-literacy-and-fact-checking-guide',
      'bangla-typography-on-the-modern-web',
      'how-to-choose-a-good-book-translation',
    ],
  },
  {
    slug: 'society-economy-and-daily-living',
    titleBn: 'নাগরিক জীবন, অর্থনীতি ও সুস্থতা',
    kickerBn: 'পাঠ-তালিকা ০২ · জীবন ও সমাজ',
    descriptionBn:
      'মৌলিক নাগরিক অধিকার, পারিবারিক বাজেট পরিকল্পনা, ডিজিটাল শৃঙ্খলা ও গভীর ঘুমের বৈজ্ঞানিক অভ্যাস—দৈনন্দিন জীবনকে আরও সুশৃঙ্খল করার চারটি ব্যবহারিক প্রবন্ধ।',
    postSlugs: [
      'citizen-rights-and-everyday-governance',
      'personal-budgeting-and-emergency-fund-bangladesh',
      'digital-hygiene-and-calm-productivity',
      'restorative-sleep-and-daily-rhythm',
    ],
  },
  {
    slug: 'bengal-heritage-nature-and-travel',
    titleBn: 'বাংলা, প্রকৃতি, ঐতিহ্য ও ভ্রমণ',
    kickerBn: 'পাঠ-তালিকা ০৩ · ইতিহাস ও ভূগোল',
    descriptionBn:
      'নদীমাতৃক বদ্বীপের জলবায়ু বাস্তবতা, বাংলার টেরাকোটা স্থাপত্য, দায়িত্বশীল ভ্রমণের প্রস্তুতি এবং পরিসরের সম্পাদকীয় নীতিমালা নিয়ে সুবিন্যস্ত পাঠক্রম।',
    postSlugs: [
      'bengal-river-delta-and-climate-adaptation',
      'terracotta-architecture-of-bengal',
      'responsible-travel-guide-bangladesh',
      'editorial-standards-and-source-policy',
    ],
  },
];

export function getReadingListBySlug(slug: string): ReadingListEntry | undefined {
  return READING_LISTS.find((l) => l.slug === slug);
}
