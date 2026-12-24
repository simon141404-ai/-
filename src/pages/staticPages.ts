import { flushRemoteWrites, getDb, initializeRemoteData, isPostPublic, submitContactMessage } from '../services/dataStore';
import { getCustomPageBySlug, getSeoConfig } from '../services/siteChrome';
import { escapeHtml, sanitizeArticleHtml, toBnDigits, updateDocumentMeta } from '../utils/format';
import { icons } from '../components/icons';

export function renderAboutPage(): string {
  const { settings, pillars, topics, posts } = getDb();
  const publishedCount = posts.filter(isPostPublic).length;

  updateDocumentMeta({
    title: `আমাদের সম্পর্কে • ${settings.siteName}`,
    description: 'পরিসরের লক্ষ্য, সম্পাদকীয় কাঠামো ও ১২টি স্তম্ভের পরিচিতি।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-8 mb-10 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">পরিচিতি</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-4">
          ${escapeHtml(settings.siteName)} • শান্ত, সুশৃঙ্খল বাংলা পাঠের পরিসর
        </h1>
        <p class="text-lg text-[var(--text-secondary)] leading-relaxed">
          দ্রুতগতির শিরোনাম ও বিভ্রান্তিকর বিজ্ঞাপনের ভিড়ে ${escapeHtml(settings.siteName)} তৈরি হয়েছে নির্ভরযোগ্য, দীর্ঘস্থায়ী এবং পাঠকবান্ধব বাংলা প্রবন্ধের জন্য।
        </p>
      </header>

      <div class="grid grid-cols-3 gap-6 py-6 mb-10 border-b border-[var(--border-hairline)] text-center sm:text-left">
        <div>
          <div class="font-editorial text-3xl font-bold tabular-nums text-[var(--text-primary)]">${toBnDigits(pillars.length)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">মূল জ্ঞানস্তম্ভ</div>
        </div>
        <div>
          <div class="font-editorial text-3xl font-bold tabular-nums text-[var(--text-primary)]">${toBnDigits(topics.length)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">নির্ধারিত বিষয়</div>
        </div>
        <div>
          <div class="font-editorial text-3xl font-bold tabular-nums text-[var(--text-primary)]">${toBnDigits(publishedCount)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">প্রকাশিত প্রবন্ধ</div>
        </div>
      </div>

      <div class="article-prose space-y-6" lang="bn">
        <h2>আমাদের মূল দর্শন</h2>
        <p>এটি কোনো ই-কমার্স ওয়েবসাইট, সোশ্যাল নেটওয়ার্ক বা সাধারণ ব্যক্তিগত ব্লগ নয়। এটি একটি সুশৃঙ্খল জ্ঞান ও প্রবন্ধ প্ল্যাটফর্ম—যেখানে শিক্ষা, সমাজ, প্রকৃতি, বিজ্ঞান, স্বাস্থ্য, অর্থনীতি, ইতিহাস, সাহিত্য ও দৈনন্দিন ব্যবহারিক গাইড এক ছাদের নিচে সহজ ভাষায় পাওয়া যাবে।</p>
        <h2>পাঠযোগ্যতা ও প্রবেশগম্যতা</h2>
        <p>বাংলাদেশের মোবাইল ব্যবহারকারী ও ধীর গতির ইন্টারনেট সংযোগের কথা মাথায় রেখে ওয়েবসাইটটি হালকা, দ্রুত ও বিজ্ঞাপনমুক্তভাবে তৈরি করা হয়েছে। প্রবন্ধের মূল অংশে কোনো ঝাপসা গ্লাস ইফেক্ট ব্যবহার করা হয়নি, যাতে দীর্ঘক্ষণ পড়তেও চোখে ক্লান্তি না আসে।</p>
        <h2>সম্পাদকীয় সতর্কতা</h2>
        <p>${escapeHtml(settings.editorialDisclaimer)}</p>
      </div>
    </div>
  `;
}

export function renderContactPage(): string {
  const { settings } = getDb();

  updateDocumentMeta({
    title: `যোগাযোগ ও মতামত • ${settings.siteName}`,
    description: 'পরামর্শ, তথ্যগত সংশোধনী বা সাধারণ জিজ্ঞাসার জন্য আমাদের লিখুন।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-8 mb-10 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">যোগাযোগ ও মতামত</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
          আমাদের লিখুন
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
          কোনো প্রবন্ধে তথ্যগত ভুল চোখে পড়লে, নতুন বিষয়ের প্রস্তাব দিতে চাইলে অথবা সাধারণ মতামত জানাতে নিচের ফর্মটি ব্যবহার করুন। সরাসরি ইমেইল: <a href="mailto:${escapeHtml(settings.contactEmail)}" class="text-[var(--accent-text)] underline">${escapeHtml(settings.contactEmail)}</a>
        </p>
      </header>

      <div id="contact-feedback" class="hidden mb-6 p-4 rounded-xl text-sm"></div>

      <form id="contact-form" novalidate class="p-6 sm:p-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-5">
        <!-- Honeypot anti-spam field -->
        <div class="hidden" aria-hidden="true">
          <label for="cf-website">Website</label>
          <input id="cf-website" name="website" type="text" tabindex="-1" autocomplete="off" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label for="cf-name" class="block text-sm font-medium text-[var(--text-primary)] mb-1.5">আপনার নাম</label>
            <input id="cf-name" name="name" type="text" required placeholder="যেমন: তানভীর আহমেদ" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
          </div>
          <div>
            <label for="cf-email" class="block text-sm font-medium text-[var(--text-primary)] mb-1.5">ইমেইল ঠিকানা</label>
            <input id="cf-email" name="email" type="email" required placeholder="apnar@email.com" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
          </div>
        </div>

        <div>
          <label for="cf-subject" class="block text-sm font-medium text-[var(--text-primary)] mb-1.5">বিষয়</label>
          <select id="cf-subject" name="subject" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
            <option value="সাধারণ মতামত">সাধারণ মতামত</option>
            <option value="তথ্যগত সংশোধনী">তথ্যগত সংশোধনী</option>
            <option value="নতুন বিষয়ের প্রস্তাব">নতুন বিষয়ের প্রস্তাব</option>
            <option value="কারিগরি সমস্যা">কারিগরি সমস্যা</option>
          </select>
        </div>

        <div>
          <label for="cf-message" class="block text-sm font-medium text-[var(--text-primary)] mb-1.5">আপনার বার্তা</label>
          <textarea id="cf-message" name="message" rows="5" required placeholder="বিস্তারিত লিখুন (ন্যূনতম ১০ অক্ষর)..." class="w-full p-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] resize-y"></textarea>
        </div>

        <div class="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p class="text-xs text-[var(--text-muted)]">আপনার ইমেইল ঠিকানা কখনো তৃতীয় পক্ষের সঙ্গে শেয়ার করা হয় না।</p>
          <button type="submit" id="cf-submit" class="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap">
            বার্তা পাঠান ${icons.arrowRight('w-4 h-4')}
          </button>
        </div>
      </form>
    </div>
  `;
}

export function bindContactFormEvents(): void {
  const form = document.getElementById('contact-form') as HTMLFormElement | null;
  const feedback = document.getElementById('contact-feedback');
  if (!form || !feedback) return;

  const showFeedback = (msg: string, ok: boolean) => {
    feedback.className = `mb-6 p-4 rounded-xl border text-sm ${
      ok
        ? 'bg-[var(--status-success-bg)] border-[var(--status-success)]/30 text-[var(--text-primary)]'
        : 'bg-[var(--status-error-bg)] border-[var(--status-error)]/30 text-[var(--text-primary)]'
    }`;
    feedback.textContent = msg;
    feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const hp = (document.getElementById('cf-website') as HTMLInputElement).value;
    if (hp) {
      showFeedback('আপনার বার্তা গ্রহণ করা হয়েছে।', true);
      form.reset();
      return;
    }

    const name = (document.getElementById('cf-name') as HTMLInputElement).value.trim();
    const email = (document.getElementById('cf-email') as HTMLInputElement).value.trim();
    const subject = (document.getElementById('cf-subject') as HTMLSelectElement).value;
    const message = (document.getElementById('cf-message') as HTMLTextAreaElement).value.trim();

    if (name.length < 2) {
      showFeedback('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (ন্যূনতম ২ অক্ষর)।', false);
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      showFeedback('অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।', false);
      return;
    }
    if (message.length < 10) {
      showFeedback('অনুগ্রহ করে বিস্তারিত বার্তা লিখুন (ন্যূনতম ১০ অক্ষর)।', false);
      return;
    }

    submitContactMessage({ name, email, subject, message });
    try {
      await flushRemoteWrites();
      showFeedback('ধন্যবাদ! আপনার বার্তা সফলভাবে সংরক্ষিত হয়েছে। সম্পাদক প্যানেলের ইনবক্স থেকে এটি পর্যালোচনা করা হবে।', true);
      form.reset();
    } catch (error) {
      await initializeRemoteData().catch(() => undefined);
      showFeedback(`বার্তাটি সংরক্ষণ করা যায়নি: ${error instanceof Error ? error.message : 'আবার চেষ্টা করুন।'}`, false);
    }
  });
}

export function renderPrivacyPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `গোপনীয়তা নীতি • ${settings.siteName}`,
    description: 'পরিসরে পাঠকের তথ্য সংরক্ষণ ও গোপনীয়তা নীতিমালা।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-6 mb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">আইনি ও নীতিগত তথ্য</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">গোপনীয়তা নীতি</h1>
      </header>
      <div class="article-prose" lang="bn">
        <p><strong>${escapeHtml(settings.siteName)}</strong> পাঠকের ব্যক্তিগত গোপনীয়তাকে সর্বোচ্চ সম্মান করে। এই ওয়েবসাইটে পাঠকদের জন্য কোনো বাধ্যতামূলক অ্যাকাউন্ট, বিজ্ঞাপনী ট্র্যাকার বা সেশন রিপ্লে ব্যবহার করা হয় না।</p>
        <h2>১. ব্রাউজার-ভিত্তিক সংরক্ষণ</h2>
        <p>আপনার সংরক্ষিত প্রবন্ধ (বুকমার্ক), পছন্দের থিম (হালকা/ডার্ক), অক্ষরের আকার এবং পাঠ-সমাপ্তির চিহ্ন কেবল আপনার নিজের ব্রাউজারের লোকাল স্টোরেজে থাকে।</p>
        <h2>২. যোগাযোগ ফর্মের তথ্য</h2>
        <p>যোগাযোগ ফর্মে দেওয়া নাম, ইমেইল ও বার্তা শুধুমাত্র আপনার মতামতের উত্তর দেওয়া ও প্রবন্ধের মানোন্নয়নের কাজে ব্যবহৃত হয়। কোনো তথ্য তৃতীয় পক্ষের কাছে বিক্রি বা হস্তান্তর করা হয় না।</p>
        <h2>৩. দৈনিক পাঠ-পরিসংখ্যান</h2>
        <p>কোন প্রবন্ধটি কতবার পঠিত হয়েছে তা জানার জন্য ব্যক্তিগত পরিচয় ছাড়াই দৈনিক সমষ্টিগত সংখ্যা রাখা হয়।</p>
        <p><em>দ্রষ্টব্য: চূড়ান্ত বাণিজ্যিক প্রকাশের আগে এই নীতিমালা বাংলাদেশের প্রযোজ্য আইন অনুযায়ী একজন অভিজ্ঞ আইনজীবীর মাধ্যমে পর্যালোচনা করে নিন।</em></p>
      </div>
    </div>
  `;
}

export function renderTermsPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `ব্যবহারের শর্তাবলি • ${settings.siteName}`,
    description: 'পরিসরের বিষয়বস্তু ব্যবহার ও কপিরাইট শর্তাবলি।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-6 mb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">আইনি ও নীতিগত তথ্য</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">ব্যবহারের শর্তাবলি</h1>
      </header>
      <div class="article-prose" lang="bn">
        <p>এই ওয়েবসাইটে প্রকাশিত সকল প্রবন্ধ, নকশা ও তথ্য সাধারণ জ্ঞান ও শিক্ষামূলক উদ্দেশ্যে সরবরাহ করা হয়েছে।</p>
        <h2>১. তথ্যগত দায়বদ্ধতা</h2>
        <p>${escapeHtml(settings.editorialDisclaimer)}</p>
        <h2>২. পুনঃপ্রকাশ ও সূত্র উল্লেখ</h2>
        <p>উৎস ও মূল লিংক উল্লেখ ছাড়া কোনো পূর্ণাঙ্গ প্রবন্ধ হুবহু পুনঃপ্রকাশ করা উচিত নয়। উদ্ধৃতির ক্ষেত্রে লেখক ও ${escapeHtml(settings.siteName)}-এর নাম স্পষ্টভাবে উল্লেখ করুন।</p>
        <h2>৩. সংশোধনী ও পরিবর্তন</h2>
        <p>সম্পাদক প্রয়োজনে যেকোনো সময় প্রবন্ধ হালনাগাদ, সংশোধন বা নীতিমালা পরিমার্জন করতে পারেন।</p>
      </div>
    </div>
  `;
}

export function renderEditorialPolicyPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `সম্পাদনা ও তথ্য যাচাই নীতি • ${settings.siteName}`,
    description: 'পরিসরের তথ্য যাচাই পদ্ধতি, নিরপেক্ষতার মানদণ্ড এবং সংশোধনী নীতিমালা।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-6 mb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">আস্থা ও স্বচ্ছতা</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
          সম্পাদনা ও তথ্য যাচাই নীতি
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed">
          ${escapeHtml(settings.siteName)}-এ প্রকাশিত প্রতিটি প্রবন্ধ কীভাবে নির্বাচিত, যাচাই এবং হালনাগাদ করা হয়—তার স্বচ্ছ রূপরেখা।
        </p>
      </header>
      <div class="article-prose space-y-6" lang="bn">
        <h2>১. নির্ভরযোগ্য উৎস ও তথ্য যাচাই</h2>
        <p>প্রতিটি তথ্যনির্ভর প্রবন্ধ, পরিসংখ্যান ও ঐতিহাসিক বিবরণ প্রকাশের আগে মূল সরকারি নথি, আন্তর্জাতিক গবেষণা প্রতিষ্ঠান, পিয়ার-রিভিউড জার্নাল অথবা প্রামাণ্য গ্রন্থের সাথে মিলিয়ে দেখা হয়। যাচাইহীন গুজব বা ভিত্তিহীন দাবি আমরা প্রকাশ করি না।</p>
        <h2>২. নিরপেক্ষতা ও ভারসাম্যপূর্ণ উপস্থাপনা</h2>
        <p>সংবেদনশীল সামাজিক, অর্থনৈতিক বা সমসাময়িক বিষয়ে একপেশে মতামতের বদলে বহুমুখী যুক্তি ও প্রেক্ষাপট স্পষ্ট ভাষায় তুলে ধরা আমাদের সম্পাদকীয় মানদণ্ড। মতামতধর্মী লেখা ও তথ্যনির্ভর বিশ্লেষণের মধ্যে স্পষ্ট পার্থক্য রাখা হয়।</p>
        <h2>৩. সংশোধনী ও হালনাগাদ নীতি</h2>
        <p>কোনো প্রকাশিত প্রবন্ধে অনিচ্ছাকৃত তথ্যগত ভুল বা বানানগত ত্রুটি ধরা পড়লে—পাঠকের ইঙ্গিতে অথবা অভ্যন্তরীণ পর্যালোচনায়—তা দ্রুত সংশোধন করা হয়। বড় কোনো তথ্যগত পরিবর্তনের ক্ষেত্রে প্রবন্ধে হালনাগাদের তারিখ উল্লেখ করা হয়।</p>
        <h2>৪. সম্পাদকীয় স্বাধীনতা ও বিজ্ঞাপনমুক্ত নীতি</h2>
        <p>পাঠকের আস্থাকে সর্বোচ্চ গুরুত্ব দিয়ে প্ল্যাটফর্মটি সম্পূর্ণ বিজ্ঞাপনমুক্ত ও বিভ্রান্তিহীন রাখা হয়েছে। কোনো বাণিজ্যিক প্রচারণা আমাদের বিষয় নির্বাচন বা সিদ্ধান্তকে প্রভাবিত করে না।</p>
        <h2>৫. সংশোধনীর জন্য যোগাযোগ</h2>
        <p>কোনো লেখায় তথ্যগত অসঙ্গতি চোখে পড়লে অনুগ্রহ করে <a href="/contact" data-link class="text-[var(--accent-text)] underline">যোগাযোগ পাতার</a> মাধ্যমে “তথ্যগত সংশোধনী” নির্বাচন করে আমাদের জানান।</p>
      </div>
    </div>
  `;
}

export function renderContributePage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `লেখা জমা দিন / অবদান রাখুন • ${settings.siteName}`,
    description: 'গবেষক, লেখক ও বিশেষজ্ঞদের জন্য পরিসরে প্রবন্ধ জমা দেওয়ার নির্দেশিকা।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-6 mb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">পাঠক ও লেখক অংশগ্রহণ</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
          লেখা জমা দিন / অবদান রাখুন
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed">
          আপনি যদি সহজ, প্রাঞ্জল ও তথ্যসমৃদ্ধ বাংলায় মৌলিক প্রবন্ধ লিখতে ভালোবাসেন—তবে ${escapeHtml(settings.siteName)}-এ আপনার লেখাকে স্বাগতম।
        </p>
      </header>
      <div class="article-prose space-y-6" lang="bn">
        <h2>যে ধরনের লেখা আমরা খুঁজছি</h2>
        <p>আমাদের ১২টি মূল জ্ঞানস্তম্ভ—শিক্ষা ও ক্যারিয়ার, বিজ্ঞান ও প্রযুক্তি, সমাজ ও সুশাসন, পরিবেশ ও প্রকৃতি, অর্থনীতি, ইতিহাস, সাহিত্য, স্বাস্থ্য এবং দৈনন্দিন ব্যবহারিক গাইড—যেকোনো একটির আওতায় দীর্ঘস্থায়ী ও তথ্যভিত্তিক প্রবন্ধ।</p>
        <h2>পাণ্ডুলিপি তৈরির সাধারণ নির্দেশনা</h2>
        <ul>
          <li><strong>মৌলিকতা:</strong> লেখাটি অবশ্যই আপনার নিজের মৌলিক রচনা হতে হবে এবং পূর্বে অন্য কোথাও হুবহু প্রকাশিত না হওয়া বাঞ্ছনীয়।</li>
          <li><strong>তথ্যসূত্র:</strong> পরিসংখ্যান, উদ্ধৃতি বা গবেষণার কথা থাকলে প্রামাণ্য সূত্রের লিংক বা বইয়ের নাম উল্লেখ করুন।</li>
          <li><strong>ভাষারীতি:</strong> সহজ, স্পষ্ট ও সাবলীল প্রমিত বাংলা ব্যবহার করুন—যাতে সাধারণ পাঠক সহজেই বিষয়টি বুঝতে পারেন।</li>
          <li><strong>শব্দসংখ্যা:</strong> সাধারণত ৮০০ থেকে ২,৫০০ শব্দের মধ্যে সুবিন্যস্ত অনুচ্ছেদ ও উপ-শিরোনামসহ লেখা হলে পড়তে আরাম হয়।</li>
        </ul>
        <h2>কীভাবে পাঠাবেন</h2>
        <p>আপনার প্রস্তাবিত লেখার শিরোনাম, সংক্ষিপ্ত সারসংক্ষেপ এবং আপনার ছোট পরিচিতি পাঠাতে পারেন আমাদের <a href="/contact" data-link class="text-[var(--accent-text)] underline">যোগাযোগ পাতার</a> মাধ্যমে অথবা সরাসরি ইমেইলে: <a href="mailto:${escapeHtml(settings.contactEmail)}" class="text-[var(--accent-text)] underline">${escapeHtml(settings.contactEmail)}</a>।</p>
        <div class="not-prose pt-4">
          <a href="/contact" data-link class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity">
            প্রবন্ধের প্রস্তাব পাঠান ${icons.arrowRight('w-4 h-4')}
          </a>
        </div>
      </div>
    </div>
  `;
}

export function renderNotFoundPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `৪০৪ • পাতা পাওয়া যায়নি • ${settings.siteName}`,
    description: 'আপনি যে পাতাটি খুঁজছেন তা পাওয়া যায়নি।',
    robots: 'noindex, nofollow',
  });

  return `
    <div class="page-enter max-w-2xl mx-auto px-4 py-24 text-center">
      <p class="font-mono text-sm tabular-nums text-[var(--accent-text)] mb-3">৪০৪</p>
      <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-4">পাতাটি পাওয়া যায়নি</h1>
      <p class="text-base text-[var(--text-secondary)] mb-8 leading-relaxed">
        হয়তো ঠিকানাটি ভুলভাবে লেখা হয়েছে অথবা প্রবন্ধটি অন্য ঠিকানায় সরিয়ে নেওয়া হয়েছে।
      </p>
      <div class="flex flex-wrap justify-center gap-3">
        <a href="/" data-link class="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">মূলপাতায় ফিরে যান</a>
        <a href="/search" data-link class="px-5 py-2.5 rounded-lg border border-[var(--border-strong)] text-sm font-medium hover:bg-[var(--bg-surface)]">প্রবন্ধ খুঁজুন</a>
      </div>
    </div>
  `;
}

/** Admin-authored page served at /p/:slug. */
export function renderCustomPage(slug: string): string {
  const { settings } = getDb();
  const page = getCustomPageBySlug(slug);
  const seo = getSeoConfig();

  if (!page || !page.isPublished) {
    updateDocumentMeta({
      title: `পাতা পাওয়া যায়নি • ${settings.siteName}`,
      description: 'অনুরোধ করা পাতা পাওয়া যায়নি।',
      robots: 'noindex, follow',
    });
    return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
      <p class="text-xs font-medium text-[var(--accent-text)] mb-2">৪০৪</p>
      <h1 class="font-editorial text-3xl font-bold text-[var(--text-primary)] mb-3">পাতাটি পাওয়া যায়নি</h1>
      <p class="text-sm text-[var(--text-secondary)] mb-6">লিংকটি ভুল হতে পারে, অথবা পাতাটি এখনো প্রকাশ করা হয়নি।</p>
      <a href="/" data-link class="inline-flex items-center rounded-full bg-[var(--accent)] px-5 py-2.5 text-[13px] font-semibold text-[var(--bg-canvas)] hover:opacity-90">মূলপাতায় ফিরুন</a>
    </div>`;
  }

  updateDocumentMeta({
    title: `${page.title} • ${settings.siteName}`,
    description: page.subtitle || settings.heroSubtitle,
    robots: 'index, follow',
    keywords: seo.keywords,
    image: seo.ogImage,
  });

  return `
    <div class="page-enter max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-6 mb-8 border-b border-[var(--border-hairline)]">
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">${escapeHtml(page.title)}</h1>
        ${page.subtitle ? `<p class="text-base text-[var(--text-secondary)] leading-relaxed">${escapeHtml(page.subtitle)}</p>` : ''}
      </header>
      <div class="article-prose space-y-4" lang="bn">${sanitizeArticleHtml(page.bodyHtml)}</div>
    </div>`;
}
