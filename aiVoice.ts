import {
  ChunkAnchor,
  EmotionId,
  LineDirection,
  QuizData,
  SfxId,
  SpeakerId,
  TtsQuotaStatus,
  VocalCue,
  VoiceEngineMode,
  VoicePace,
  VoiceTonePreset,
} from '../types';
import {
  buildStoryTimeline,
  normalizePureBengali,
  parseScriptLine,
  type GlobalVoiceMode,
} from './storyParser';
import {
  AmbienceSegment,
  mixNatureAmbienceIntoStereoBuffers,
  mixSfxIntoStereoBuffers,
  resolveAmbienceBedForScene,
  SfxTimelineEvent,
} from './sfxEngine';
import { hasOwnKeys, loadModelPref, synthesizeWithOwnKeys } from './geminiDirect';

export type AiVoicePresetId =
  | 'auto'
  | 'bd_nabanita'
  | 'bd_pradeep'
  | 'Kore'
  | 'Puck'
  | 'Charon'
  | 'Zephyr'
  | 'Fenrir'
  | 'story_sad'
  | 'story_news'
  | 'story_kids'
  | 'dr_kanto'
  | 'robin_thriller'
  | 'sakib_energy'
  | 'kobir_calm'
  | 'sabina_teacher'
  | 'nadia_soft'
  | 'farhan_doc';

export interface AiVoicePreset {
  id: AiVoicePresetId;
  apiVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  label: string;
  desc: string;
  style: string;
  expressive?: boolean;
  isAutoCast?: boolean;
}

export const AI_VOICE_PRESETS: AiVoicePreset[] = [
  {
    id: 'auto',
    apiVoice: 'Kore',
    label: 'নারী + পুরুষ (অটো)',
    desc: 'মায়াবী নারী ও উষ্ণ পুরুষ কণ্ঠ একসাথে',
    style:
      'Soulful Bangladeshi Bengali duet storytelling blending a warm male narrator and a tender, mayabi female narrator with natural emotion, sighs, and character voices.',
    expressive: true,
    isAutoCast: true,
  },
  {
    id: 'bd_nabanita',
    apiVoice: 'Kore',
    label: 'নবনীতা (বাংলাদেশি)',
    desc: 'নারী · খাঁটি ও স্বাভাবিক বাংলাদেশি কণ্ঠ',
    style:
      'Authentic, warm, ordinary Bangladeshi Bengali female speaker with natural Dhaka pronunciation and effortless conversational tone.',
    expressive: true,
  },
  {
    id: 'bd_pradeep',
    apiVoice: 'Fenrir',
    label: 'প্রদীপ (বাংলাদেশি)',
    desc: 'পুরুষ · খাঁটি ও স্বাভাবিক বাংলাদেশি কণ্ঠ',
    style:
      'Authentic Bangladeshi Bengali male narrator with crystal-clear standard Dhaka pronunciation, warm human tone, and steady storytelling flow.',
    expressive: true,
  },
  {
    id: 'Kore',
    apiVoice: 'Kore',
    label: 'সুমাইয়া',
    desc: 'নারী · উষ্ণ গল্পকথক',
    style:
      'Warm, expressive, heartfelt Bangladeshi Bengali female storyteller speaking clearly with natural emotional cadence.',
    expressive: true,
  },
  {
    id: 'Puck',
    apiVoice: 'Puck',
    label: 'আরিফ',
    desc: 'পুরুষ · স্পষ্ট ও স্বাভাবিক গল্পকথক',
    style:
      'Clear, engaging, natural Bengali male narrator reading smoothly with vivid human expression and pauses.',
    expressive: true,
  },
  {
    id: 'Charon',
    apiVoice: 'Charon',
    label: 'দাদু',
    desc: 'পুরুষ · গম্ভীর ও প্রবীণ',
    style:
      'Calm, deep, wise older Bangladeshi Bengali grandfather voice telling a nostalgic story warmly and gently.',
    expressive: true,
  },
  {
    id: 'Zephyr',
    apiVoice: 'Zephyr',
    label: 'মিথিলা',
    desc: 'নারী · মিষ্টি ও তরুণী',
    style:
      'Bright, sweet, youthful Bangladeshi Bengali female voice reading with warmth, wonder, and expressive rhythm.',
    expressive: true,
  },
  {
    id: 'Fenrir',
    apiVoice: 'Fenrir',
    label: 'রাহুল',
    desc: 'পুরুষ · নাটকীয় ও গভীর',
    style:
      'Deep, dramatic Bangladeshi Bengali male voice actor with strong emotional depth for suspense, grief, and triumph.',
    expressive: true,
  },
  {
    id: 'story_sad',
    apiVoice: 'Kore',
    label: 'অদিতি',
    desc: 'নারী · করুণ ও আবেগঘন',
    style:
      'Tender, soulful, softly emotional Bangladeshi Bengali female voice with gentle sighing pauses for touching stories.',
    expressive: true,
  },
  {
    id: 'story_news',
    apiVoice: 'Puck',
    label: 'তানভীর',
    desc: 'পুরুষ · ভরাট উপস্থাপক',
    style:
      'Crisp, confident, broadcast-quality Bangladeshi Bengali male presenter with clean diction and measured pacing.',
    expressive: false,
  },
  {
    id: 'story_kids',
    apiVoice: 'Zephyr',
    label: 'টুটুল',
    desc: 'শিশুতোষ ও চঞ্চল কণ্ঠ',
    style:
      'Playful, cheerful, animated Bangladeshi Bengali storyteller perfect for children fables and bright cartoon adventures.',
    expressive: true,
  },
  {
    id: 'dr_kanto',
    apiVoice: 'Fenrir',
    label: 'ডাঃ কান্ত',
    desc: 'পুরুষ · বিজ্ঞান/DVM শিক্ষক',
    style:
      'Confident, warm, reassuring Bangladeshi Bengali veterinary professor explaining science simply to students and farmers.',
    expressive: true,
  },
  {
    id: 'sabina_teacher',
    apiVoice: 'Kore',
    label: 'সাবিনা',
    desc: 'নারী · স্পষ্ট শিক্ষিকা',
    style:
      'Clear, friendly, articulate Bangladeshi Bengali female teacher explaining lessons patiently step by step.',
    expressive: true,
  },
  {
    id: 'robin_thriller',
    apiVoice: 'Fenrir',
    label: 'রবিন',
    desc: 'পুরুষ · রহস্য ও থ্রিলার',
    style:
      'Husky, suspenseful, gripping Bangladeshi Bengali thriller narrator with tense dramatic timing and low resonance.',
    expressive: true,
  },
  {
    id: 'sakib_energy',
    apiVoice: 'Puck',
    label: 'সাকিব',
    desc: 'পুরুষ · উত্তেজিত ও রিলস',
    style:
      'High-energy, punchy, enthusiastic Bangladeshi Bengali Reels and YouTube Shorts creator voice with crisp hooks.',
    expressive: true,
  },
  {
    id: 'kobir_calm',
    apiVoice: 'Charon',
    label: 'কবির',
    desc: 'পুরুষ · শান্ত ও দার্শনিক',
    style:
      'Calm, soothing, reflective Bangladeshi Bengali male voice ideal for life lessons, quotes, and calm motivation.',
    expressive: true,
  },
  {
    id: 'nadia_soft',
    apiVoice: 'Zephyr',
    label: 'নাদিয়া',
    desc: 'নারী · কোমল ও রোমান্টিক',
    style:
      'Soft, melodic, deeply affectionate Bangladeshi Bengali female voice full of grace and gentle warmth.',
    expressive: true,
  },
  {
    id: 'farhan_doc',
    apiVoice: 'Charon',
    label: 'ফারহান',
    desc: 'পুরুষ · ডকুমেন্টারি কণ্ঠ',
    style:
      'Authoritative, steady, cinematic Bangladeshi Bengali documentary narrator with crystal-clear pronunciation.',
    expressive: false,
  },
];

export const VOICE_PACE_OPTIONS: Array<{ id: VoicePace; label: string; style: string }> = [
  { id: 'slow', label: 'ধীর', style: 'slow, measured pace with clear natural pauses' },
  { id: 'normal', label: 'স্বাভাবিক', style: 'natural conversational storytelling pace' },
  { id: 'fast', label: 'দ্রুত', style: 'lively, brisk, energetic Reels pace' },
];

export const EMOTION_LABELS_BN: Record<EmotionId, string> = {
  calm: 'শান্ত',
  happy: 'আনন্দ',
  sad: 'দুঃখ',
  regret: 'আক্ষেপ',
  excited: 'উত্তেজনা',
  love: 'ভালোবাসা',
  suspense: 'রহস্য',
  inspire: 'অনুপ্রেরণা',
};

export const SPEAKER_LABELS_BN: Record<SpeakerId, string> = {
  narrator: 'বর্ণনাকারী',
  rafi: 'রাফি',
  mina: 'মিনা',
  dadu: 'দাদু',
  vet: 'ডাঃ কান্ত',
};

const EMOTION_STYLE_MAP: Record<EmotionId, string> = {
  calm: 'gentle, warm, steady Bangladeshi Bengali storytelling pace with soft natural pauses',
  happy: 'smiling, joyful, upbeat Bangladeshi Bengali voice radiating happiness and warmth',
  sad: 'soft, heartbroken, sorrowful Bangladeshi Bengali voice speaking slowly with tender grief',
  regret: 'deeply wistful, sighing, regretful Bangladeshi Bengali delivery conveying longing and remorse',
  excited: 'energetic, amazed, lively Bangladeshi Bengali voice with bright anticipation and punch',
  love: 'affectionate, tender, intimate Bangladeshi Bengali voice full of care and softness',
  suspense: 'hushed, tense, mysterious Bangladeshi Bengali pacing building quiet anticipation',
  inspire: 'proud, resolute, uplifting Bangladeshi Bengali delivery filled with courage and hope',
};

/**
 * Lightweight local Bengali emotion detector used when AI direction hasn't been fetched yet.
 */
export function detectEmotionLocal(text: string): { emotion: EmotionId; style: string } {
  const t = text;
  if (/যন্ত্রণা|তীব্র ব্যথা|ছটফট|আর্তনাদ|জ্বালা|মরে যাচ্ছি|বুক ফেটে|অসহ্য ব্যথা|শরীর ভেঙে|ব্যথায়/.test(t)) {
    return {
      emotion: 'sad',
      style:
        'raw real-life physical or emotional agony and pain, tight trembling breath, strained slow human voice, heavy organic pauses',
    };
  }
  if (/কান্না|কাঁদ|অশ্রু|ফুঁপিয়ে|চোখ ভিজে|চোখের জল|চোখে পানি|হাউমাউ/.test(t)) {
    return {
      emotion: 'sad',
      style:
        'choked with quiet real tears and heartbreak, fragile trembling human voice, soft breathy inhale between words',
    };
  }
  if (/দীর্ঘশ্বাস|হায়রে|হায়|আহারে|উফ|ক্লান্ত|হাঁপিয়ে|পারছি না আর|হাল ছেড়ে|নিঃশেষ/.test(t)) {
    return {
      emotion: 'regret',
      style:
        'weary, deeply exhausted real human sigh, heavy unhurried exhale, quiet heartfelt resignation',
    };
  }
  if (/বিশ্বাসঘাতক|প্রতারণা|ধোঁকা|বেঈমান|পিঠে ছুরি|মিথ্যা আশ্বাস/.test(t)) {
    return {
      emotion: 'sad',
      style:
        'stunned, shattered, bitterly hurt real human voice trembling with disbelief at a painful betrayal',
    };
  }
  if (/ঈর্ষা|হিংসা|জ্বলে পুড়ে|সহ্য হয় না|অন্যের ভালো/.test(t)) {
    return {
      emotion: 'suspense',
      style: 'tight, guarded, subtly bitter human tone holding back envy and simmering resentment',
    };
  }
  if (/মিনতি|আকুতি|অনুনয়|হাত জোড়|দয়া করে|ক্ষমা করে দাও|ভিক্ষা|ফিরে এসো/.test(t)) {
    return {
      emotion: 'regret',
      style: 'fragile, earnest, trembling voice pleading softly from the heart with raw vulnerability',
    };
  }
  if (/আফসোস|আক্ষেপ|যদি আগে|ভুল করেছিলাম|ভুল করেছি|অনুতাপ|পারলাম না|হারিয়ে ফেললাম|কেমন করে|ক্ষমা|ইশ|কেন যে/.test(t)) {
    return { emotion: 'regret', style: EMOTION_STYLE_MAP.regret };
  }
  if (/ঝড়|বজ্রপাত|বিদ্যুৎ|তুফান|কালো মেঘ|প্রচণ্ড বাতাস|ঘূর্ণিঝড়|বাজ পড়ল/.test(t)) {
    return {
      emotion: 'suspense',
      style: 'gripping, tense, dramatic storm-night voice echoing sudden thunderous urgency and suspense',
    };
  }
  if (/রাগ|ক্রোধ|ক্ষোভ|রেগে|চিৎকার|ধমক|বদমাশ|অন্যায়|সহ্য করব না|থামো|বের হও|বিরক্ত/.test(t)) {
    return {
      emotion: 'excited',
      style:
        'genuinely angry, sharp, tense real human voice with controlled fury, firm forceful punch and charged breath',
    };
  }
  if (/অস্বস্তি|লজ্জা|দ্বিধা|ইতস্তত|সংকোচ|ঘৃণা|বিবমিষা|ভালো লাগছে না|কেমন যেন লাগছে/.test(t)) {
    return {
      emotion: 'suspense',
      style:
        'hesitant, awkward, uneasy everyday human voice with subtle micro-pauses conveying discomfort and hesitation',
    };
  }
  if (/অশান্তি|অস্থির|উদ্বেগ|টেনশন|দুশ্চিন্তা|ঘুম আসে না|পাগল হয়ে|কী হবে|মনে শান্তি নেই/.test(t)) {
    return {
      emotion: 'suspense',
      style:
        'anxious, restless, unsettled human cadence with uneven hurried breath and worried tension underneath every word',
    };
  }
  if (/একাকী|নিঃসঙ্গ|নির্জন|কেউ নেই|ফাঁকা বাড়ি|নিঃশব্দে বসে/.test(t)) {
    return {
      emotion: 'sad',
      style: 'quiet, spacious, softly aching lonely voice fading gently into stillness',
    };
  }
  if (/ভয়|আতঙ্ক|শিউরে|আঁতকে|কাঁপছি|কাঁপছে|ভীত|ভূত|বিপদ|অন্ধকার|রহস্য|সর্বনাশ/.test(t)) {
    return {
      emotion: 'suspense',
      style:
        'shaken, hushed real human fear and dread, slightly unsteady breath, nervous quiet tension',
    };
  }
  if (/ফিসফিস|চুপিচুপি|গোপন|কেউ শুনবে|আস্তে বলো|চুপ/.test(t)) {
    return {
      emotion: 'suspense',
      style: 'intimate quiet close-mic breathy human whisper as if sharing a real secret',
    };
  }
  if (/দুঃখ|কষ্ট|মারা|মৃত্যু|ব্যথা|একা|অসহায়|হতাশ|মন খারাপ|মনখারাপ|ভাঙা|শূন্য|বিদায়|মিস করছি/.test(t)) {
    return { emotion: 'sad', style: EMOTION_STYLE_MAP.sad };
  }
  if (/বৃষ্টি|বর্ষা|টাপুরটুপুর|মেঘলা|শ্রাবণ|বাদল|ভিজছি|ঝমঝম/.test(t)) {
    return {
      emotion: 'calm',
      style: 'cozy, gentle, slightly wistful rainy-day tone speaking softly as if watching monsoon raindrops',
    };
  }
  if (/ছায়া|বটতলা|ঠান্ডা হাওয়া|শীতল বাতাস|সন্ধ্যা|বিকেল|নদীর ধারে|শান্ত ছায়া/.test(t)) {
    return {
      emotion: 'calm',
      style: 'cool, restful, peaceful shaded-afternoon voice with unhurried breezy calm and serenity',
    };
  }
  if (/রোদ|রৌদ্র|সকালের আলো|ভোরের আলো|সূর্যোদয়|ভোর|মিষ্টি রোদ|সোনালী আলো/.test(t)) {
    return {
      emotion: 'happy',
      style: 'bright, airy, fresh sunlit morning voice radiating open warmth, clarity, and gentle optimism',
    };
  }
  if (/কৃতজ্ঞ|শুকরিয়া|ধন্যবাদ|দোয়া করি|আশীর্বাদ|ঋণী/.test(t)) {
    return {
      emotion: 'love',
      style: 'warm, humble, deeply thankful voice glowing with genuine heartfelt gratitude and blessing',
    };
  }
  if (/স্বস্তি|আলহামদুলিল্লাহ|বাঁচলাম|অবশেষে|শান্তি পেলাম|ঠিক হয়ে গেল|নিশ্চিন্ত/.test(t)) {
    return {
      emotion: 'calm',
      style: 'soft relaxed human exhale of genuine relief, warm reassuring calm returning to the voice',
    };
  }
  if (/স্মৃতি|পুরনো|ছোটবেলা|আগের দিন|মনে পড়ে|কত বছর|সেই দিনগুলো/.test(t)) {
    return {
      emotion: 'love',
      style: 'warm, soft, reflective nostalgic human tone remembering cherished past days with bittersweet affection',
    };
  }
  if (/মুগ্ধ|অপূর্ব দৃশ্য|স্বপ্নের মতো|বিস্ময়|তাকিয়ে রইলাম|অদ্ভুত সুন্দর/.test(t)) {
    return {
      emotion: 'happy',
      style: 'soft breathy tone of quiet amazement and childlike wonder soaking in something breathtaking',
    };
  }
  if (/আচ্ছা তাই নাকি|বাহ কী কাণ্ড|তামাশা|বাহানা|ঢং|মশকরা/.test(t)) {
    return {
      emotion: 'happy',
      style: 'wry everyday sarcastic human tone with dry playful inflection, completely natural conversational speech',
    };
  }
  if (/বিরক্তি|একঘেয়ে|ভালো লাগেনা|বিরক্তিকর|আবার সেই/.test(t)) {
    return {
      emotion: 'calm',
      style: 'slightly flat, unhurried, mildly weary everyday tone conveying quiet boredom and monotony',
    };
  }
  if (/ভালোবাস|মায়া|স্নেহ|আদর|হৃদয়|মমতা|জড়িয়ে|আলিঙ্গন|বুক/.test(t)) {
    return { emotion: 'love', style: EMOTION_STYLE_MAP.love };
  }
  if (/খিলখিল|হাসি|হেসে|হাস|কৌতুক|মজা করে|ঠাট্টা/.test(t)) {
    return {
      emotion: 'happy',
      style: 'warm genuinely amused real human voice with a light natural smile and relaxed chuckle',
    };
  }
  if (/দৃঢ় সংকল্প|জেদ|প্রতিজ্ঞা|হার মানব না|অবশ্যই পারব|করেই ছাড়ব/.test(t)) {
    return {
      emotion: 'inspire',
      style: 'firm, steady, deeply determined voice full of unshakable resolve and quiet grit',
    };
  }
  if (/অবাক|হঠাৎ|অবিশ্বাস্য|দারুণ|ওয়াও|চমৎকার|উত্তেজ|!/.test(t)) {
    return { emotion: 'excited', style: EMOTION_STYLE_MAP.excited };
  }
  if (/খুশি|আনন্দ|উৎসব|অভিনন্দন|ঈদ|পূজা|মজা|জিত/.test(t)) {
    return { emotion: 'happy', style: EMOTION_STYLE_MAP.happy };
  }
  if (/স্বপ্ন|সাহস|সফল|বিজয়|জয়|গর্ব|অর্জন|বিশ্বাস|আশা|লক্ষ্য|পরিশ্রম/.test(t)) {
    return { emotion: 'inspire', style: EMOTION_STYLE_MAP.inspire };
  }
  return { emotion: 'calm', style: EMOTION_STYLE_MAP.calm };
}

/**
 * Smart Bengali gender/role detector for automatic radio-drama dialogue casting:
 * Picks female (`mina`), elder male (`dadu`), doctor (`vet`), or young male (`rafi`)
 * even when the story doesn't use explicit `Name:` prefixes!
 */
export function inferSpeakerFromBengaliLead(leadText: string): SpeakerId | null {
  const s = leadText.trim();
  if (!s) return null;

  // Match the last (closest-to-verb) explicit non-possessive speaker mention in the clause
  // so phrases like "মায়ের হাত ধরে রাফি বলল" accurately cast `rafi`, NOT `mina`!
  const speakerPatterns: Array<{ speaker: SpeakerId; regex: RegExp }> = [
    {
      speaker: 'vet',
      regex:
        /(?:^|[\s,।])(ডাক্তার(?:নি)?|ডাঃ|চিকিৎসক|বিজ্ঞানী|অধ্যাপক|গবেষক|প্রফেসর|ভেটেরিনারি|সার্জন)(?=[\s,।:]|$)/g,
    },
    {
      speaker: 'mina',
      regex:
        /(?:^|[\s,।])(মা|আম্মা|মিনা|মেয়ে(?:টি|টা)?|বোন(?:টি|টা)?|আপু|দিদি|নারী(?:টি|টা)?|মহিলা(?:টি|টা)?|স্ত্রী|বউ(?:টি|টা|মা)?|বৌদি|ভাবী|ননদ|শাশুড়ি|খালা|ফুফু|চাচী|মামী|মাসি|পিসি|কাকী|জেঠী|দাদি|দাদী|নানি|নানী|ম্যাডাম|রানী|ছাত্রী|কন্যা|তরুণী|যুবতী|আন্টি|বান্ধবী|সখী|শিক্ষিকা|নার্স|বৃদ্ধা|বুড়ি|রুপা|সুমী|তিশা|রিনা|সালমা|ফাতেমা|আয়েশা|তানিয়া|নাদিয়া|জেরিন|শিমু|প্রিয়া|নীলা|লতা)(?=[\s,।:]|$)/g,
    },
    {
      speaker: 'dadu',
      regex:
        /(?:^|[\s,।])(দাদু|নানা|বৃদ্ধ(?:টি|টা)?|বাবা|আব্বা|পিতা|মুরুব্বি|চাচা|মামা|খালু|ফুপা|শ্বশুর|কাকা|শিক্ষক|স্যার|মাস্টার|কৃষক|চাষি|বুড়ো|দাদা|জেঠা|ইমাম|হুজুর|মৌলভি|ওস্তাদ|ভদ্রলোক)(?=[\s,।:]|$)/g,
    },
    {
      speaker: 'rafi',
      regex:
        /(?:^|[\s,।])(রাফি|ছেলে(?:টি|টা)?|ভাই(?:টি|টা|য়া)?|যুবক|তরুণ|ছাত্র|স্বামী|বন্ধু|দোস্ত|সহপাঠী|খোকা|রহিম|করিম|আরিফ|সাকিব|তানভীর|কামাল|জামাল|হাসান|ইমন|সিয়াম|রাকিব|সুমন|নাসির|ফাহিম|রিফাত|মামুন|আশিক|আব্দুল্লাহ|মেহেদী|রিকশাওয়ালা|দোকানদার|জেলে|মাঝি|পুলিশ|ড্রাইভার|লোক(?:টি|টা)?|মানুষ(?:টি|টা)?|পুরুষ(?:টি|টা)?)(?=[\s,।:]|$)/g,
    },
  ];

  // Strip trailing speech verb chunk only after locating indices; prefer the match closest to the end of the clause
  let bestSpeaker: SpeakerId | null = null;
  let bestIndex = -1;
  for (const { speaker, regex } of speakerPatterns) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(s)) !== null) {
      const idx = m.index + (m[0].length - m[1].length);
      if (idx > bestIndex) {
        bestIndex = idx;
        bestSpeaker = speaker;
      }
    }
  }
  return bestSpeaker;
}

/**
 * Splits a single narrative Bengali line containing quoted dialogue into distinct
 * narrator + character turns so radio-drama mode naturally switches between male,
 * female, elder, and doctor voices like a real audio play!
 */
export interface DialogueTurn {
  text: string;
  speaker: SpeakerId;
  emotion: EmotionId;
  style: string;
  mood?: string;
  vocalCue?: VocalCue;
  pauseBeforeMs?: number;
  pauseAfterMs?: number;
  characterSlot?: 0 | 1 | 2;
  spaceEffect?: 'none' | 'distant' | 'phone' | 'room' | 'cave';
  intensity?: number;
  sfx?: string;
}

export function smartSplitDialogueTurns(
  text: string,
  defaultSpeaker: SpeakerId,
  defaultEmotion: EmotionId,
  defaultStyle: string,
  meta?: {
    mood?: string;
    vocalCue?: VocalCue;
    pauseBeforeMs?: number;
    pauseAfterMs?: number;
    characterSlot?: 0 | 1 | 2;
    spaceEffect?: 'none' | 'distant' | 'phone' | 'room' | 'cave';
    intensity?: number;
    sfx?: string;
  }
): DialogueTurn[] {
  const clean = text.trim();
  if (!clean) return [];

  // Match: opening quoted speech + trailing attribution (e.g., “মন খারাপ কোরো না,” মা বললেন।)
  const leadingQMatch = clean.match(/^[“"']([^"“”]{2,420})[”"']\s+(.{2,})$/);
  if (leadingQMatch) {
    const quote = leadingQMatch[1].trim();
    const tail = leadingQMatch[2].trim();
    const inferred =
      inferSpeakerFromBengaliLead(tail) || (defaultSpeaker !== 'narrator' ? defaultSpeaker : null);
    if (inferred) {
      const quoteEmo = detectEmotionLocal(`${quote} ${tail}`);
      return [
        {
          text: quote,
          speaker: inferred,
          emotion: quoteEmo.emotion !== 'calm' ? quoteEmo.emotion : defaultEmotion,
          style: `${defaultStyle}. ${quoteEmo.style}`.slice(0, 360),
          mood: meta?.mood,
          vocalCue: meta?.vocalCue,
          pauseBeforeMs: meta?.pauseBeforeMs,
          pauseAfterMs: 420,
          characterSlot: meta?.characterSlot,
          spaceEffect: meta?.spaceEffect,
          intensity: meta?.intensity,
        },
        {
          text: tail,
          speaker: 'narrator',
          emotion: defaultEmotion,
          style: defaultStyle,
          pauseBeforeMs: 320,
          pauseAfterMs: meta?.pauseAfterMs,
        },
      ];
    }
  }

  // Match: lead narration + quoted speech + optional trailing narration
  const qMatch = clean.match(/^([^"“”]{2,110}?)\s*[“"']([^"“”]{2,420})[”"']\s*(.*)$/);
  if (qMatch) {
    const lead = qMatch[1].trim();
    const quote = qMatch[2].trim();
    const tail = qMatch[3].trim();
    const leadHasSpeechVerb =
      /(?:বলল|বললেন|বলে|কহিল|কইলেন|শুধাল|শুধালেন|জিজ্ঞেস|উত্তর|জবাব|ডাকল|ডাকলেন|হাঁক|চেঁচাল|ফিসফিস|কাঁদল|হেসে|জানাল|জানালেন|শুনল|আদেশ|মিনতি|অনুরোধ|ধমক|নালিশ)/.test(
        lead
      );
    const inferred =
      (leadHasSpeechVerb ? inferSpeakerFromBengaliLead(lead) : null) ||
      inferSpeakerFromBengaliLead(tail) ||
      inferSpeakerFromBengaliLead(lead) ||
      (defaultSpeaker !== 'narrator' ? defaultSpeaker : null);

    if (inferred) {
      const turns: DialogueTurn[] = [];
      if (lead.length >= 2) {
        turns.push({
          text: lead,
          speaker: 'narrator',
          emotion: defaultEmotion,
          style: defaultStyle,
          pauseBeforeMs: meta?.pauseBeforeMs,
          pauseAfterMs: 360,
        });
      }
      const quoteEmo = detectEmotionLocal(`${lead} ${quote}`);
      turns.push({
        text: quote,
        speaker: inferred,
        emotion: quoteEmo.emotion !== 'calm' ? quoteEmo.emotion : defaultEmotion,
        style: `${defaultStyle}. ${quoteEmo.style}`.slice(0, 360),
        mood: meta?.mood,
        vocalCue: meta?.vocalCue,
        pauseBeforeMs: 260,
        pauseAfterMs: tail.length >= 2 ? 420 : meta?.pauseAfterMs,
        characterSlot: meta?.characterSlot,
        spaceEffect: meta?.spaceEffect,
        intensity: meta?.intensity,
      });
      if (tail.length >= 2) {
        turns.push({
          text: tail,
          speaker: 'narrator',
          emotion: defaultEmotion,
          style: defaultStyle,
          pauseBeforeMs: 340,
          pauseAfterMs: meta?.pauseAfterMs,
        });
      }
      return turns;
    }
  }

  // Fallback for unquoted speech lines: "মা বললেন আমার খুব মন খারাপ।"
  const unquotedMatch = clean.match(
    /^([^,।?!]{2,65}?(?:বলল|বললেন|কহিল|কইলেন|শুধাল|জিজ্ঞেস করল|জিজ্ঞেস করলেন|উত্তর দিল|উত্তর দিলেন|জবাব দিল|জবাব দিলেন|ডেকে বলল|হেসে বলল|কাঁদতে কাঁদতে বলল|দীর্ঘশ্বাস ফেলে বলল|চমকে উঠে বলল|রেগে বলল|ফিসফিস করে বলল)[,ঃ:]?)\s+(.{4,})$/
  );
  if (unquotedMatch) {
    const lead = unquotedMatch[1].trim();
    const spoken = unquotedMatch[2].trim();
    const inferred = inferSpeakerFromBengaliLead(lead);
    if (inferred) {
      const spokenEmo = detectEmotionLocal(`${lead} ${spoken}`);
      return [
        {
          text: lead,
          speaker: 'narrator',
          emotion: defaultEmotion,
          style: defaultStyle,
          pauseBeforeMs: meta?.pauseBeforeMs,
          pauseAfterMs: 320,
        },
        {
          text: spoken,
          speaker: inferred,
          emotion: spokenEmo.emotion !== 'calm' ? spokenEmo.emotion : defaultEmotion,
          style: `${defaultStyle}. ${spokenEmo.style}`.slice(0, 360),
          mood: meta?.mood,
          vocalCue: meta?.vocalCue,
          pauseBeforeMs: 220,
          pauseAfterMs: meta?.pauseAfterMs,
          characterSlot: meta?.characterSlot,
          spaceEffect: meta?.spaceEffect,
          intensity: meta?.intensity,
        },
      ];
    }
  }

  // Whole-line speaker inference when no split is needed
  const directSpeaker =
    defaultSpeaker !== 'narrator' ? defaultSpeaker : inferSpeakerFromBengaliLead(clean);
  if (directSpeaker && /(?:বলল|বললেন|কহিল|শুধাল|ডাকল|চেঁচাল|কাঁদল|ফিসফিস)/.test(clean)) {
    return [{ text: clean, speaker: directSpeaker, emotion: defaultEmotion, style: defaultStyle, ...meta }];
  }
  return [{ text: clean, speaker: defaultSpeaker, emotion: defaultEmotion, style: defaultStyle, ...meta }];
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Instant offline Bengali Story Director fallback (reuses all 38 scenes, 33+ actions,
 * character & emotion detection) so static hosts like GitHub Pages never fail!
 */
function buildLocalStoryDirections(
  lines: string[],
  explainerMode: boolean
): LineDirection[] {
  const timeline = buildStoryTimeline(
    lines,
    null,
    explainerMode ? 'vet' : 'rafi'
  );
  return timeline.map((line, idx) => {
    const parsed = parseScriptLine(line.text);
    const local = detectEmotionLocal(parsed.spokenText || line.text);
    const inferredSpeaker = inferSpeakerFromBengaliLead(parsed.spokenText || line.text);
    const speaker: SpeakerId =
      parsed.speaker ??
      (line.hasDialogue && inferredSpeaker
        ? inferredSpeaker
        : line.characterId === 'mina'
        ? 'mina'
        : line.characterId === 'dadu'
        ? 'dadu'
        : line.characterId === 'vet'
        ? 'vet'
        : line.hasDialogue
        ? 'rafi'
        : 'narrator');
    const resolvedChar =
      speaker !== 'narrator' ? (speaker as LineDirection['characterId']) : line.characterId;
    return {
      index: idx,
      sceneId: line.sceneId,
      characterId: resolvedChar,
      speaker,
      emotion: parsed.emotion ?? local.emotion,
      style: [parsed.styleHint, local.style].filter(Boolean).join('. '),
      action: line.action,
      coCharacterId: line.coCharacterId,
      coCharacterRole: line.coCharacterRole,
    };
  });
}

/**
 * Calls server-side /api/analyze-story in batches of 45 lines to produce
 * intelligent scene, character, speaker, and emotion/regret directions for every line.
 * Automatically falls back to the built-in local Bengali analyzer when running on
 * static hosts (such as GitHub Pages) where no backend server exists.
 */
export async function analyzeStoryWithAI(
  lines: string[],
  signal?: AbortSignal,
  explainerMode = false,
  directorOptions?: {
    voiceMode?: GlobalVoiceMode;
    styleNotes?: string[];
    emotionOverride?: EmotionId;
    onQuotaUpdate?: (quota: TtsQuotaStatus) => void;
  }
): Promise<{
  directions: LineDirection[];
  hookText: string;
  quiz?: QuizData;
  source: 'ai' | 'local';
}> {
  const batchSize = 45;
  const allDirections: LineDirection[] = [];
  let hookText = '';
  let quiz: QuizData | undefined;

  for (let offset = 0; offset < lines.length; offset += batchSize) {
    if (signal?.aborted) {
      throw new Error('বিশ্লেষণ বাতিল করা হয়েছে।');
    }
    const batch = lines.slice(offset, offset + batchSize);
    let priorCastContext = '';
    if (allDirections.length > 0) {
      const speakerCounts: Record<string, number> = {};
      for (const prev of allDirections) {
        speakerCounts[prev.speaker] = (speakerCounts[prev.speaker] ?? 0) + 1;
      }
      const castSummary = Object.entries(speakerCounts)
        .map(([sp, count]) => `${sp}:${count}`)
        .join(', ');
      const lastMood = allDirections[allDirections.length - 1]?.mood ?? '';
      priorCastContext = `Previous speakers used (${castSummary}); last mood=${lastMood}; opening snippet="${lines[0]?.slice(0, 120) ?? ''}". Keep the exact same POV and character gender assignments.`;
    }
    let response: Response;
    try {
      response = await fetch('/api/analyze-story', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: batch,
          explainerMode,
          priorCastContext,
          voiceMode: directorOptions?.voiceMode ?? 'auto',
          directorStyleNotes: directorOptions?.styleNotes?.join('. ').slice(0, 360) ?? '',
          emotionOverride: directorOptions?.emotionOverride ?? '',
        }),
        signal,
      });
    } catch (err) {
      if (signal?.aborted) {
        throw new Error('বিশ্লেষণ বাতিল করা হয়েছে।');
      }
      // Static host / offline fallback
      console.warn('Story API unreachable, using local Bengali analyzer:', err);
      return {
        directions: buildLocalStoryDirections(lines, explainerMode),
        hookText: '',
        source: 'local',
      };
    }

    const contentType = response.headers.get('content-type') || '';
    const isStaticMissing =
      response.status === 404 ||
      response.status === 405 ||
      !contentType.includes('application/json');

    if (isStaticMissing) {
      return {
        directions: buildLocalStoryDirections(lines, explainerMode),
        hookText: '',
        source: 'local',
      };
    }

    let payload: {
      hookText?: string;
      quiz?: QuizData;
      directions?: LineDirection[];
      quota?: TtsQuotaStatus;
      error?: string;
    } = {};
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return {
        directions: buildLocalStoryDirections(lines, explainerMode),
        hookText: '',
        source: 'local',
      };
    }
    if (payload.quota && directorOptions?.onQuotaUpdate) {
      directorOptions.onQuotaUpdate(payload.quota);
    }

    if (!response.ok || !Array.isArray(payload.directions)) {
      if (offset === 0) {
        return {
          directions: buildLocalStoryDirections(lines, explainerMode),
          hookText: '',
          source: 'local',
        };
      }
      throw new Error(
        payload.error || 'গল্প বিশ্লেষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    }

    if (offset === 0 && typeof payload.hookText === 'string' && payload.hookText.trim()) {
      hookText = payload.hookText.trim();
    }
    if (offset === 0 && payload.quiz?.question && Array.isArray(payload.quiz.options)) {
      quiz = payload.quiz;
    }

    for (const d of payload.directions) {
      allDirections.push({
        ...d,
        index: offset + d.index,
      });
    }
  }

  return { directions: allDirections, hookText, quiz, source: 'ai' };
}

export interface TtsChunkPlan {
  lineStart: number;
  lineEnd: number; // Exclusive
  lines: DialogueTurn[];
}

/**
 * Quota-smart TTS chunk planner:
 * Packs up to ~2,500 chars (~26 lines, ~3–4 min of Bengali speech!) into ONE request
 * so users stretch every free daily Gemini request (flash-tts + flash-lite-tts) into
 * far more FULL human-like stories per day!
 */
export function buildTtsChunkPlan(
  rawLines: string[],
  lineMeta?: Array<{
    speaker?: SpeakerId;
    emotion?: EmotionId;
    style?: string;
    mood?: string;
    vocalCue?: VocalCue;
    pauseBeforeMs?: number;
    pauseAfterMs?: number;
    characterSlot?: 0 | 1 | 2;
    spaceEffect?: 'none' | 'distant' | 'phone' | 'room' | 'cave';
    intensity?: number;
    sfx?: string;
  }>,
  maxChars?: number,
  autoCastDialogue = false
): TtsChunkPlan[] {
  // Scene-balanced 900-char chunks prevent Gemini timeouts & keep emotional acting intense
  const effectiveMaxChars = maxChars ?? 900;
  const maxLinesPerChunk = autoCastDialogue ? 28 : 18;

  const plans: TtsChunkPlan[] = [];
  let batch: TtsChunkPlan['lines'] = [];
  let batchStart = 0;
  let batchLen = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i].replace(/\s+/g, ' ').trim();
    if (!raw) continue;

    const parsed = parseScriptLine(raw);
    const spoken = parsed.spokenText.trim();
    if (!spoken) continue;

    const local = detectEmotionLocal(spoken);
    const meta = lineMeta?.[i];
    const dirJoin = parsed.rawDirections.join(' ');
    const tagVocalCue: VocalCue | undefined = /দীর্ঘশ্বাস|sigh/i.test(dirJoin)
      ? 'sigh'
      : /হাসি|খিলখিল|laugh|chuckle/i.test(dirJoin)
      ? 'laugh'
      : /চমক|হাঁপ|gasp|shock/i.test(dirJoin)
      ? 'gasp'
      : /শ্বাস|breath/i.test(dirJoin)
      ? 'breath'
      : /ফিসফিস|whisper/i.test(dirJoin)
      ? 'whisper'
      : /কান্না|কাঁদ|অশ্রু|cry|sob|tremble/i.test(dirJoin)
      ? 'tremble'
      : undefined;
    const tagPauseBeforeMs = /বিরতি|থাম|pause|silence/i.test(dirJoin) ? 680 : undefined;
    const combinedStyle = [parsed.styleHint, meta?.style || local.style]
      .filter(Boolean)
      .join('. ');

    const splitPieces = (input: string, maxLen: number): string[] => {
      if (input.length <= maxLen) return [input];
      const sentences = input.split(/(?<=[।?!,;])\s+/);
      const out: string[] = [];
      let buf = '';
      for (const s of sentences) {
        if (!s) continue;
        if (s.length > maxLen) {
          if (buf) {
            out.push(buf);
            buf = '';
          }
          const words = s.split(' ');
          let wb = '';
          for (const w of words) {
            if (wb && wb.length + w.length + 1 > maxLen) {
              out.push(wb);
              wb = w;
            } else {
              wb = wb ? `${wb} ${w}` : w;
            }
          }
          if (wb) out.push(wb);
          continue;
        }
        if (buf && buf.length + s.length + 1 > maxLen) {
          out.push(buf);
          buf = s;
        } else {
          buf = buf ? `${buf} ${s}` : s;
        }
      }
      if (buf) out.push(buf);
      return out;
    };

    const pieces = splitPieces(spoken, effectiveMaxChars);
    for (const piece of pieces) {
      const baseSpeaker = parsed.speaker ?? meta?.speaker ?? ('narrator' as SpeakerId);
      const baseEmotion = parsed.emotion ?? meta?.emotion ?? local.emotion;
      const baseStyle = combinedStyle || local.style;
      const turnMeta =
        meta || tagVocalCue || tagPauseBeforeMs
          ? {
              mood: meta?.mood,
              vocalCue: tagVocalCue ?? meta?.vocalCue,
              pauseBeforeMs: tagPauseBeforeMs ?? meta?.pauseBeforeMs,
              pauseAfterMs: meta?.pauseAfterMs,
              characterSlot: meta?.characterSlot,
              spaceEffect: meta?.spaceEffect,
              intensity: meta?.intensity,
              sfx: meta?.sfx,
            }
          : undefined;
      const turns: DialogueTurn[] =
        autoCastDialogue && !parsed.speaker
          ? smartSplitDialogueTurns(piece, baseSpeaker, baseEmotion, baseStyle, turnMeta)
          : [
              {
                text: piece,
                speaker: baseSpeaker,
                emotion: baseEmotion,
                style: baseStyle,
                ...turnMeta,
              },
            ];

      for (const item of turns) {
        if (
          batch.length > 0 &&
          (batchLen + item.text.length + 2 > effectiveMaxChars || batch.length >= maxLinesPerChunk)
        ) {
          plans.push({
            lineStart: batchStart,
            lineEnd: i,
            lines: batch,
          });
          batch = [item];
          batchStart = i;
          batchLen = item.text.length;
        } else {
          if (batch.length === 0) batchStart = i;
          batch.push(item);
          batchLen += item.text.length + (batch.length > 1 ? 2 : 0);
        }
      }
    }
  }

  if (batch.length > 0) {
    plans.push({
      lineStart: batchStart,
      lineEnd: rawLines.length,
      lines: batch,
    });
  }

  return plans;
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  // TPDF dithering produces clean, grain-free 16-bit studio WAV quantization
  let offset = 44;
  let randSeed = 0x12345678;
  const nextRand = () => {
    randSeed = (randSeed * 1664525 + 1013904223) >>> 0;
    return randSeed / 0xffffffff - 0.5;
  };
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const dither = (nextRand() + nextRand()) / 32768;
    const quantized = Math.max(-1, Math.min(1, s + dither));
    view.setInt16(
      offset,
      Math.round(quantized < 0 ? quantized * 0x8000 : quantized * 0x7fff),
      true
    );
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function encodeStereoWav(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const frames = Math.min(left.length, right.length);
  const dataSize = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  let randSeed = 0x12345678;
  const nextRand = () => {
    randSeed = (randSeed * 1664525 + 1013904223) >>> 0;
    return randSeed / 0xffffffff - 0.5;
  };
  for (let i = 0; i < frames; i++, offset += 4) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    const ditherL = (nextRand() + nextRand()) / 32768;
    const ditherR = (nextRand() + nextRand()) / 32768;
    const qL = Math.max(-1, Math.min(1, l + ditherL));
    const qR = Math.max(-1, Math.min(1, r + ditherR));
    view.setInt16(offset, Math.round(qL < 0 ? qL * 0x8000 : qL * 0x7fff), true);
    view.setInt16(offset + 2, Math.round(qR < 0 ? qR * 0x8000 : qR * 0x7fff), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function concatStereoWithMicroCrossfade(
  parts: Array<{ left: Float32Array; right: Float32Array }>,
  sampleRate: number
): { left: Float32Array; right: Float32Array } {
  const valid = parts.filter((p) => p.left.length > 0 && p.right.length > 0);
  if (valid.length === 0) return { left: new Float32Array(0), right: new Float32Array(0) };
  if (valid.length === 1) return valid[0];
  const fadeLen = Math.min(Math.floor(sampleRate * 0.008), 192);
  let total = 0;
  for (let i = 0; i < valid.length; i++) {
    total += Math.min(valid[i].left.length, valid[i].right.length) - (i > 0 ? fadeLen : 0);
  }
  const outL = new Float32Array(Math.max(1, total));
  const outR = new Float32Array(Math.max(1, total));
  let pos = 0;
  for (let i = 0; i < valid.length; i++) {
    const pL = valid[i].left;
    const pR = valid[i].right;
    const pLen = Math.min(pL.length, pR.length);
    if (i === 0) {
      outL.set(pL.subarray(0, pLen), 0);
      outR.set(pR.subarray(0, pLen), 0);
      pos = pLen;
    } else {
      const ov = Math.min(fadeLen, pos, pLen);
      for (let k = 0; k < ov; k++) {
        const w = k / Math.max(1, ov);
        outL[pos - ov + k] = outL[pos - ov + k] * (1 - w) + pL[k] * w;
        outR[pos - ov + k] = outR[pos - ov + k] * (1 - w) + pR[k] * w;
      }
      if (pLen > ov) {
        outL.set(pL.subarray(ov, pLen), pos);
        outR.set(pR.subarray(ov, pLen), pos);
      }
      pos += pLen - ov;
    }
  }
  return { left: outL.subarray(0, pos), right: outR.subarray(0, pos) };
}

function mixDownToMono(buffer: AudioBuffer): Float32Array {
  const len = buffer.length;
  const channels = buffer.numberOfChannels;
  if (channels === 1) return new Float32Array(buffer.getChannelData(0));
  const out = new Float32Array(len);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) out[i] += data[i];
  }
  for (let i = 0; i < len; i++) out[i] /= channels;
  return out;
}

/**
 * Anti-aliased resampler (biquad Nyquist pre-filter when downsampling + cubic interpolation)
 * eliminates metallic aliasing distortion on Bengali sibilants (স, শ, ষ, ছ, চ).
 */
function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  let src = input;
  if (toRate < fromRate && input.length > 16) {
    // 2-pole Butterworth anti-aliasing low-pass at 0.45 * toRate
    const fc = toRate * 0.45;
    const w0 = (2 * Math.PI * fc) / fromRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 0.707);
    const a0 = 1 + alpha;
    const b0 = ((1 - cosW) / 2) / a0;
    const b1 = (1 - cosW) / a0;
    const b2 = b0;
    const a1 = (-2 * cosW) / a0;
    const a2 = (1 - alpha) / a0;
    const filtered = new Float32Array(input.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < input.length; i++) {
      const x0 = input[i];
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
      filtered[i] = y0;
    }
    src = filtered;
  }

  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(src.length / ratio));
  const out = new Float32Array(outLen);
  const last = src.length - 1;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const t = pos - idx;
    // 4-point Catmull-Rom cubic interpolation for silky-smooth waveforms
    const p0 = src[Math.max(0, idx - 1)] ?? 0;
    const p1 = src[Math.min(last, idx)] ?? 0;
    const p2 = src[Math.min(last, idx + 1)] ?? p1;
    const p3 = src[Math.min(last, idx + 2)] ?? p2;
    const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const b = p0 - 2.5 * p1 + 2.0 * p2 - 0.5 * p3;
    const c = -0.5 * p0 + 0.5 * p2;
    const d = p1;
    out[i] = ((a * t + b) * t + c) * t + d;
  }
  return out;
}

/**
 * Generates subtle -62dB organic studio room tone so pauses feel like a real continuous
 * studio take instead of mathematically dead digital silence.
 */
function createRoomToneGap(sampleCount: number, seedInit = 0x5f3759df): Float32Array {
  const out = new Float32Array(sampleCount);
  let seed = seedInit >>> 0;
  let lp = 0;
  for (let i = 0; i < sampleCount; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    lp += (white - lp) * 0.06;
    out[i] = lp * 0.00008;
  }
  return out;
}

// Synthetic pink-noise exhale puffs and comb-filter echo taps were removed so neural
// Bangladeshi voices stay 100% pure, crisp, upfront, and studio-clean with zero hiss or echo!

/**
 * Concatenates PCM segments using a gentle 6ms cosine micro-crossfade at boundaries
 * to eliminate clicks, pops, or hard join artifacts.
 */
function concatWithMicroCrossfade(parts: Float32Array[], sampleRate: number): Float32Array {
  if (parts.length === 0) return new Float32Array(0);
  if (parts.length === 1) return parts[0].slice();
  const fadeLen = Math.min(Math.floor(sampleRate * 0.006), 144);
  let totalLen = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    const overlap = Math.min(fadeLen, Math.floor(parts[i - 1].length / 4), Math.floor(parts[i].length / 4));
    totalLen += parts[i].length - overlap;
  }
  const out = new Float32Array(totalLen);
  out.set(parts[0], 0);
  let pos = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    const cur = parts[i];
    const overlap = Math.min(fadeLen, Math.floor(parts[i - 1].length / 4), Math.floor(cur.length / 4));
    const start = pos - overlap;
    for (let k = 0; k < overlap; k++) {
      const t = k / Math.max(1, overlap);
      const wIn = 0.5 * (1 - Math.cos(Math.PI * t));
      const wOut = 1 - wIn;
      out[start + k] = out[start + k] * wOut + cur[k] * wIn;
    }
    out.set(cur.subarray(overlap), pos);
    pos += cur.length - overlap;
  }
  return out;
}

function summarizeChunkStyle(
  items: TtsChunkPlan['lines'],
  baseStyle: string,
  paceStyle: string
): string {
  const counts = new Map<EmotionId, number>();
  for (const it of items) {
    counts.set(it.emotion, (counts.get(it.emotion) ?? 0) + 1);
  }
  let top: EmotionId = 'calm';
  let maxC = 0;
  for (const [emo, c] of counts.entries()) {
    if (c > maxC) {
      maxC = c;
      top = emo;
    }
  }
  const dominantLineStyle = items.find((it) => it.emotion === top && it.style)?.style;
  const emoStyle = dominantLineStyle || items[0]?.style || EMOTION_STYLE_MAP[top];
  return `${baseStyle} ${paceStyle}. Delivery: ${emoStyle}`.slice(0, 440);
}

export interface VoiceStudioOptions {
  tonePreset?: VoiceTonePreset;
  bassBoost?: number; // 0..4 dB
  clarityBoost?: number; // 0..4 dB
}

export interface GenerateAiVoiceOptions {
  lines: string[];
  lineMeta?: Array<{
    speaker?: SpeakerId;
    emotion?: EmotionId;
    style?: string;
    mood?: string;
    vocalCue?: VocalCue;
    pauseBeforeMs?: number;
    pauseAfterMs?: number;
    characterSlot?: 0 | 1 | 2;
    spaceEffect?: 'none' | 'distant' | 'phone' | 'room' | 'cave';
    intensity?: number;
    sfx?: string;
  }>;
  voiceId: AiVoicePresetId;
  voicePace?: VoicePace;
  engineMode?: VoiceEngineMode;
  preferFreeNeural?: boolean;
  studioOptions?: VoiceStudioOptions;
  signal: AbortSignal;
  onProgress: (completedChunks: number, totalChunks: number) => void;
  onQuotaUpdate?: (quota: TtsQuotaStatus) => void;
}

// Bounded LRU raw-PCM cache (24 entries): changing Radio/Cinema/Bass/Clarity re-masters offline in <0.1s with ZERO API cost!
const MAX_TTS_CACHE_ENTRIES = 24;
const ttsChunkCache = new Map<
  string,
  { pcmL: Float32Array; pcmR: Float32Array; sampleRate: number; provider: 'gemini' | 'neural_free' | 'gtts_free' }
>();

async function fetchTtsWithTimeoutAndRetry(
  bodyPayload: Record<string, unknown>,
  outerSignal: AbortSignal,
  timeoutMs = 45000,
  onQuotaUpdate?: (quota: TtsQuotaStatus) => void
): Promise<{
  audioBase64: string;
  audioPartsBase64?: string[];
  partPausesMs?: number[];
  partSighs?: boolean[];
  partMoods?: string[];
  partRoles?: string[];
  partSpaces?: string[];
  partIntensities?: number[];
  mimeType?: string;
  provider?: string;
  quota?: TtsQuotaStatus;
}> {
  // নিজের API কী থাকলে ব্রাউজার থেকেই সরাসরি Gemini; 'অটো' মোডে ব্যর্থ হলে সার্ভারে যাবে
  let ownError: Error | null = null;
  if (bodyPayload.engineMode !== 'free_only' && hasOwnKeys()) {
    try {
      return await synthesizeWithOwnKeys(bodyPayload, outerSignal);
    } catch (err) {
      if (outerSignal.aborted || bodyPayload.engineMode === 'gemini_only') throw err;
      ownError = err instanceof Error ? err : new Error(String(err));
    }
  }

  let lastErr: Error = new Error('বাংলা AI ভয়েস তৈরি করা যায়নি।');
  for (let attempt = 0; attempt < 3; attempt++) {
    if (outerSignal.aborted) {
      throw new Error('ভয়েস তৈরি বাতিল করা হয়েছে।');
    }
    const localCtrl = new AbortController();
    const timer = window.setTimeout(() => localCtrl.abort(), timeoutMs);
    const onOuterAbort = () => localCtrl.abort();
    outerSignal.addEventListener('abort', onOuterAbort, { once: true });

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        signal: localCtrl.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (
        response.status === 404 ||
        response.status === 405 ||
        (response.ok && !contentType.includes('application/json'))
      ) {
        if (ownError) throw ownError;
        throw new Error(
          'এই লিংকে (যেমন GitHub Pages) ব্যাকএন্ড সার্ভার চালু নেই, তাই অটো ভয়েস তৈরি হবে না। সার্ভার ভয়েসের জন্য পাবলিশ করা অ্যাপের লিংকটি খুলুন—অথবা এখানে "ফ্রি শুনে দেখুন", MP3 আপলোড, মাইক রেকর্ড ও অফলাইন মিউজিক ব্যবহার করুন।'
        );
      }

      let payload: {
        audioBase64?: string;
        audioPartsBase64?: string[];
        partPausesMs?: number[];
        partSighs?: boolean[];
        partMoods?: string[];
        partRoles?: string[];
        partSpaces?: string[];
        partIntensities?: number[];
        mimeType?: string;
        provider?: string;
        quota?: TtsQuotaStatus;
        error?: string;
      } = {};
      try {
        payload = (await response.json()) as typeof payload;
      } catch {
        // Non-JSON upstream error
      }
      if (payload.quota && onQuotaUpdate) {
        onQuotaUpdate(payload.quota);
      }

      if (response.ok && (payload.audioBase64 || payload.audioPartsBase64?.length)) {
        return {
          audioBase64: payload.audioBase64 ?? payload.audioPartsBase64?.[0] ?? '',
          audioPartsBase64: payload.audioPartsBase64,
          partPausesMs: payload.partPausesMs,
          partSighs: payload.partSighs,
          partMoods: payload.partMoods,
          partRoles: payload.partRoles,
          partSpaces: payload.partSpaces,
          partIntensities: payload.partIntensities,
          mimeType: payload.mimeType,
          provider: payload.provider,
          quota: payload.quota,
        };
      }

      lastErr = new Error(
        payload.error || 'বাংলা AI ভয়েস তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      // Do not retry on client auth/config OR quota/rate-limit errors (prevents 99s stalls!)
      if (
        response.status === 400 ||
        response.status === 403 ||
        response.status === 429 ||
        response.status === 503
      ) {
        throw lastErr;
      }
    } catch (err) {
      if (outerSignal.aborted) {
        throw new Error('ভয়েস তৈরি বাতিল করা হয়েছে।');
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        lastErr = new Error('একটি অংশের ভয়েস তৈরি হতে বেশি সময় লেগেছে — আবার চেষ্টা করা হচ্ছে...');
      } else if (err instanceof Error) {
        lastErr = err;
        // Stop retrying immediately on quota, auth, OR missing static-host server messages
        if (err === ownError || /দৈনিক সীমা|API কী|অনুমতির|ব্যাকএন্ড সার্ভার চালু নেই/.test(err.message)) {
          throw err;
        }
      }
    } finally {
      window.clearTimeout(timer);
      outerSignal.removeEventListener('abort', onOuterAbort);
    }

    if (attempt < 1) {
      await new Promise((r) => window.setTimeout(r, 700));
    }
  }
  throw lastErr;
}

/**
 * 100% FREE, UNLIMITED in-browser Bengali voice preview using Web Speech API.
 * Works offline and even on GitHub Pages or when Gemini Free Tier's 10/day quota is full!
 */
export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakBengaliBrowser(
  rawLines: string[],
  pace: VoicePace = 'normal',
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  try {
    synth.resume();
  } catch {
    // ignore resume errors
  }

  const text = rawLines
    .map((l) => parseScriptLine(l).spokenText.trim())
    .filter(Boolean)
    .join('. ');
  if (!text) return false;

  const utter = new SpeechSynthesisUtterance(text);
  const pickBengaliVoice = () => {
    const voices = synth.getVoices();
    return (
      voices.find((v) => /^bn[-_]BD/i.test(v.lang)) ||
      voices.find((v) => /^bn[-_]IN/i.test(v.lang)) ||
      voices.find((v) => /^bn/i.test(v.lang))
    );
  };
  const bnVoice = pickBengaliVoice();
  if (bnVoice) {
    utter.voice = bnVoice;
    utter.lang = bnVoice.lang;
  } else {
    utter.lang = 'bn-BD';
  }
  utter.rate = pace === 'slow' ? 0.85 : pace === 'fast' ? 1.15 : 0.98;
  utter.pitch = 1.0;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  synth.speak(utter);
  return true;
}

/**
 * Generates expressive Bengali narration (single-voice OR multi-character auto cast!)
 * with adaptive batching, 2x parallel execution for long stories, timeout/retry,
 * resume caching (never loses finished chunks!), and compact 22.05kHz WAV output!
 */
export async function generateStoryAiVoice(opts: GenerateAiVoiceOptions): Promise<{
  blob: Blob;
  voiceLabel: string;
  chunkAnchors: ChunkAnchor[];
  voiceProvider: 'gemini' | 'neural_free' | 'gtts_free';
}> {
  const {
    lines,
    lineMeta,
    voiceId,
    voicePace = 'normal',
    engineMode: rawEngineMode,
    preferFreeNeural = false,
    studioOptions,
    signal,
    onProgress,
    onQuotaUpdate,
  } = opts;
  const engineMode: VoiceEngineMode = rawEngineMode ?? (preferFreeNeural ? 'free_only' : 'auto');
  const tonePreset: VoiceTonePreset = studioOptions?.tonePreset ?? 'natural';
  const bassBoost = Math.max(0, Math.min(4, studioOptions?.bassBoost ?? 0));
  const clarityBoost = Math.max(0, Math.min(4, studioOptions?.clarityBoost ?? 0));
  const paceStyle =
    VOICE_PACE_OPTIONS.find((p) => p.id === voicePace)?.style ?? VOICE_PACE_OPTIONS[1].style;
  const preset = AI_VOICE_PRESETS.find((p) => p.id === voiceId) ?? AI_VOICE_PRESETS[0];
  // নিজের কী থাকলে বড় অংশে পাঠানো হয়, যাতে অনুরোধ (ও কোটা) কম খরচ হয়
  const ownKeyMode = engineMode !== 'free_only' && hasOwnKeys();
  const plans = buildTtsChunkPlan(
    lines,
    lineMeta,
    ownKeyMode ? 1800 : undefined,
    Boolean(preset.isAutoCast)
  );
  if (plans.length === 0) {
    throw new Error('ভয়েস তৈরির জন্য আগে একটি বাংলা গল্প লিখুন।');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('আপনার ব্রাউজারে অডিও প্রসেসিং সুবিধা নেই।');
  }

  // Request native 24kHz AudioContext so Edge Neural & Gemini WAV decode 1:1 bit-exact!
  let ctx: AudioContext;
  try {
    ctx = new AudioCtx({ sampleRate: 24000 });
  } catch {
    ctx = new AudioCtx();
  }
  const decodedSegments: Array<{ left: Float32Array; right: Float32Array } | null> = new Array(
    plans.length
  ).fill(null);
  // Native 24kHz matches both Edge Neural & Gemini TTS (1:1 zero resampling distortion!)
  const targetSampleRate = 24000;
  let completedCount = 0;
  let resolvedProvider: 'gemini' | 'neural_free' | 'gtts_free' = 'gemini';

  try {
    onProgress(0, plans.length);

    const processChunk = async (i: number) => {
      if (signal.aborted) {
        throw new Error('ভয়েস তৈরি বাতিল করা হয়েছে।');
      }
      const plan = plans[i];
      const useMulti = Boolean(preset.isAutoCast);
      // Cache key intentionally excludes tone/Bass/Clarity so studio EQ tweaks cost ZERO credits!
      const cacheKey = `st3d|${ownKeyMode ? `own-${loadModelPref()}` : 'srv'}|${preset.id}|${voicePace}|${engineMode}|${plan.lines
        .map(
          (l) =>
            `${l.speaker}:${l.characterSlot ?? 0}:${l.spaceEffect ?? ''}:${l.intensity ?? ''}:${l.emotion}:${l.mood ?? ''}:${l.vocalCue ?? ''}:${l.pauseBeforeMs ?? ''}:${l.pauseAfterMs ?? ''}:${l.text}`
        )
        .join('||')}`;

      const hasCustomStudioTone =
        tonePreset !== 'natural' || bassBoost > 0 || clarityBoost > 0;
      const cached = ttsChunkCache.get(cacheKey);
      if (cached) {
        // Refresh LRU order
        ttsChunkCache.delete(cacheKey);
        ttsChunkCache.set(cacheKey, cached);
        const isCachedFree = cached.provider === 'neural_free' || cached.provider === 'gtts_free';
        if (isCachedFree) resolvedProvider = cached.provider;
        const clonedL = resampleLinear(cached.pcmL, cached.sampleRate, targetSampleRate).slice();
        const clonedR = resampleLinear(cached.pcmR, cached.sampleRate, targetSampleRate).slice();
        if (isCachedFree && clonedL.length > 32) {
          masterVoicePcm(clonedL, targetSampleRate, false, studioOptions, !hasCustomStudioTone, true);
          masterVoicePcm(clonedR, targetSampleRate, false, studioOptions, !hasCustomStudioTone, true);
        } else if (hasCustomStudioTone && clonedL.length > 32) {
          masterVoicePcm(clonedL, targetSampleRate, false, studioOptions, false, true);
          masterVoicePcm(clonedR, targetSampleRate, false, studioOptions, false, true);
        }
        decodedSegments[i] = { left: clonedL, right: clonedR };
        completedCount++;
        onProgress(completedCount, plans.length);
        return;
      }

      const bodyPayload: Record<string, unknown> = useMulti
        ? {
            mode: 'multi',
            pace: voicePace,
            engineMode,
            preferFreeNeural: engineMode === 'free_only',
            segments: plan.lines.map((l) => ({
              speaker: l.speaker,
              text: l.text,
              style: `${paceStyle}. ${l.style}`.slice(0, 380),
              mood: l.mood,
              vocalCue: l.vocalCue,
              pauseBeforeMs: l.pauseBeforeMs,
              pauseAfterMs: l.pauseAfterMs,
              characterSlot: l.characterSlot,
              spaceEffect: l.spaceEffect,
              intensity: l.intensity,
            })),
            speakerVoices: {
              narrator: 'Fenrir',
              rafi: 'Puck',
              mina: 'Zephyr',
              dadu: 'Charon',
              vet: 'Fenrir',
            },
          }
        : {
            mode: 'single',
            presetId: preset.id,
            pace: voicePace,
            engineMode,
            preferFreeNeural: engineMode === 'free_only',
            text: plan.lines.map((l) => l.text).join('\n\n'),
            voice: preset.apiVoice,
            expressive: Boolean(preset.expressive),
            style: summarizeChunkStyle(plan.lines, preset.style, paceStyle),
          };

      const payload = await fetchTtsWithTimeoutAndRetry(
        bodyPayload,
        signal,
        50000,
        onQuotaUpdate
      );
      if (payload.provider === 'neural_free' || payload.provider === 'gtts_free') {
        resolvedProvider = payload.provider;
      }
      const partList =
        Array.isArray(payload.audioPartsBase64) && payload.audioPartsBase64.length > 0
          ? payload.audioPartsBase64
          : [payload.audioBase64];
      const isFreeNeural = payload.provider === 'neural_free' || payload.provider === 'gtts_free';

      const trimAndFadeEdge = (buf: Float32Array, sr: number): Float32Array => {
        if (!isFreeNeural || buf.length < sr * 0.15) return buf;
        // Ultra-gentle threshold preserves soft Bengali consonants (হ, স, শ, ষ, ফ, খ, ক, ত, থ) & whisper tails
        const thresh = 0.0007;
        let start = 0;
        while (start < buf.length - 1 && Math.abs(buf[start]) < thresh) start++;
        let end = buf.length - 1;
        while (end > start && Math.abs(buf[end]) < thresh) end--;
        const padLead = Math.floor(sr * 0.075);
        const padTail = Math.floor(sr * 0.13);
        const sIdx = Math.max(0, start - padLead);
        const eIdx = Math.min(buf.length, end + padTail);
        const slice = eIdx > sIdx ? buf.slice(sIdx, eIdx) : buf.slice();
        // Smooth 18ms cosine fade-in/fade-out eliminates clicks, pops & harsh cuts
        const fadeSamples = Math.min(Math.floor(sr * 0.018), Math.floor(slice.length / 4));
        for (let k = 0; k < fadeSamples; k++) {
          const w = 0.5 * (1 - Math.cos((Math.PI * k) / Math.max(1, fadeSamples)));
          slice[k] *= w;
          slice[slice.length - 1 - k] *= w;
        }
        return slice;
      };

      const balancePartLoudness = (buf: Float32Array): Float32Array => {
        if (!isFreeNeural || buf.length < 160) return buf;
        let sq = 0;
        let peak = 0.001;
        for (let k = 0; k < buf.length; k++) {
          const v = buf[k];
          sq += v * v;
          const av = Math.abs(v);
          if (av > peak) peak = av;
        }
        const rms = Math.sqrt(sq / buf.length);
        if (rms < 0.006) return buf;
        // Equalize narrator, male, female, and elder voices cleanly to matching rich studio volume
        const g = Math.min(1.9, Math.max(0.55, 0.162 / rms), 0.92 / peak);
        const out = new Float32Array(buf.length);
        for (let k = 0; k < buf.length; k++) out[k] = buf[k] * g;
        return out;
      };

      const applyBiquadFilter = (
        input: Float32Array,
        sr: number,
        type: 'highpass' | 'lowpass' | 'peaking',
        freq: number,
        Q = 0.707,
        gainDb = 0
      ): Float32Array => {
        const out = new Float32Array(input.length);
        const w0 = (2 * Math.PI * Math.min(freq, sr * 0.45)) / sr;
        const cosW = Math.cos(w0);
        const sinW = Math.sin(w0);
        const alpha = sinW / (2 * Q);
        let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
        if (type === 'highpass') {
          b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = (1 + cosW) / 2;
          a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
        } else if (type === 'lowpass') {
          b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = (1 - cosW) / 2;
          a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
        } else {
          const A = Math.pow(10, gainDb / 40);
          b0 = 1 + alpha * A; b1 = -2 * cosW; b2 = 1 - alpha * A;
          a0 = 1 + alpha / A; a1 = -2 * cosW; a2 = 1 - alpha / A;
        }
        const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let k = 0; k < input.length; k++) {
          const x0 = input[k];
          const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
          x2 = x1; x1 = x0; y2 = y1; y1 = y0;
          out[k] = y0;
        }
        return out;
      };

      const applyCharacterArchetypePcm = (buf: Float32Array, sr: number, role?: string): Float32Array => {
        if (buf.length < 256) return buf;
        if (role === 'ghost') {
          // Clean ominous -16% pitch/time darkening (zero hiss, zero muddy comb echo)
          const darkened = resampleLinear(buf, sr, Math.round(sr * 1.19));
          // Gentle warm sub-bass chest darkening (~160Hz +2.8dB) for chilling haunted authority
          const warmGhost = applyBiquadFilter(darkened, sr, 'peaking', 160, 0.75, 2.8);
          // Subtle single haunting low-volume trailing breath echo (135ms @ 0.14 gain)
          const d = Math.floor(sr * 0.135);
          if (d > 0 && d < warmGhost.length) {
            const dry = warmGhost.slice();
            for (let k = d; k < warmGhost.length; k++) {
              warmGhost[k] += dry[k - d] * 0.14;
            }
          }
          return warmGhost;
        }
        if (role === 'child') {
          // Crisp gentle +13% youthful lift for explicit কচি/শিশু/kid tags
          return resampleLinear(buf, sr, Math.round(sr * 0.88));
        }
        if (role === 'male_alt') {
          // Distinct 3rd male friend: super-subtle clean +4.5% youthful tone shift
          return resampleLinear(buf, sr, Math.round(sr * 0.955));
        }
        if (role === 'female_alt') {
          // Distinct 3rd female character: super-subtle clean +4% brighter tone shift
          return resampleLinear(buf, sr, Math.round(sr * 0.962));
        }
        return buf;
      };

      const applyVoiceSpacePcm = (
        buf: Float32Array,
        sr: number,
        spaceEffect?: string,
        intensity?: number
      ): { pcm: Float32Array; gainMult: number } => {
        let out = buf;
        let gainMult = 1.0;

        if (spaceEffect === 'phone') {
          // Crisp, authentic telephone bandpass (340Hz–3150Hz, zero static hiss)
          out = applyBiquadFilter(applyBiquadFilter(out, sr, 'highpass', 340, 0.85), sr, 'lowpass', 3150, 0.85);
          out = applyBiquadFilter(out, sr, 'peaking', 1650, 1.1, 2.2);
          gainMult = 0.9;
        } else if (spaceEffect === 'distant') {
          // Smooth upstairs / far-away perspective (gentle rolloff + single soft 95ms reflection + level dip)
          out = applyBiquadFilter(applyBiquadFilter(out, sr, 'highpass', 180, 0.7), sr, 'lowpass', 2400, 0.72);
          const d = Math.floor(sr * 0.095);
          if (d > 0 && d < out.length) {
            const dry = out.slice();
            for (let k = d; k < out.length; k++) out[k] += dry[k - d] * 0.11;
          }
          gainMult = 0.72;
        } else if (spaceEffect === 'room') {
          // Subtle clean empty-room / hallway reflections
          const filtered = applyBiquadFilter(out, sr, 'lowpass', 4500, 0.7);
          const d1 = Math.floor(sr * 0.048);
          const d2 = Math.floor(sr * 0.096);
          const dry = filtered.slice();
          for (let k = 0; k < filtered.length; k++) {
            if (k >= d1) filtered[k] += dry[k - d1] * 0.13;
            if (k >= d2) filtered[k] += dry[k - d2] * 0.075;
          }
          out = filtered;
          gainMult = 0.95;
        } else if (spaceEffect === 'cave') {
          // Wide atmospheric cave / mountain echo (extended tail)
          const filtered = applyBiquadFilter(out, sr, 'lowpass', 3800, 0.7);
          const tailSamples = Math.min(sr * 1, Math.floor(sr * 0.62));
          const extended = new Float32Array(filtered.length + tailSamples);
          extended.set(filtered, 0);
          const taps: Array<[number, number]> = [
            [0.18, 0.22],
            [0.36, 0.12],
            [0.54, 0.06],
          ];
          for (const [sec, amp] of taps) {
            const d = Math.floor(sr * sec);
            for (let k = 0; k < filtered.length; k++) {
              if (k + d < extended.length) extended[k + d] += filtered[k] * amp;
            }
          }
          out = extended;
          gainMult = 0.94;
        }

        // Climax presence lift strictly for urgent peak lines (>= 0.8) — clean, zero distortion
        if (typeof intensity === 'number' && intensity >= 0.8 && spaceEffect !== 'distant') {
          out = applyBiquadFilter(out, sr, 'peaking', 2600, 0.9, 1.3);
        }
        return { pcm: out, gainMult };
      };

      const getStereoPanForRole = (role?: string, partIdx = 0): number => {
        switch (role) {
          case 'male':
            return partIdx % 2 === 0 ? -0.24 : 0.24;
          case 'female':
            return partIdx % 2 === 0 ? -0.22 : 0.22;
          case 'male_alt':
            return 0.34;
          case 'female_alt':
            return -0.34;
          case 'elder':
            return 0.16;
          case 'child':
            return -0.18;
          case 'ghost':
            return 0.0; // Ghost gets dedicated wide stereo shadow layer!
          default:
            return 0.0; // Narrator / Vet always dead center
        }
      };

      const stereoParts: Array<{ left: Float32Array; right: Float32Array }> = [];
      let maleCounter = 0;
      let femaleCounter = 0;
      for (let pIdx = 0; pIdx < partList.length; pIdx++) {
        const b64 = partList[pIdx];
        if (!b64) continue;
        const partBytes = base64ToArrayBuffer(b64);
        const decodedPart = await ctx.decodeAudioData(partBytes.slice(0));
        const monoPart = mixDownToMono(decodedPart);
        const resampled = resampleLinear(monoPart, decodedPart.sampleRate, targetSampleRate);
        const role = payload.partRoles?.[pIdx];
        const shaped = isFreeNeural
          ? applyCharacterArchetypePcm(resampled, targetSampleRate, role)
          : resampled;
        const spaced = isFreeNeural
          ? applyVoiceSpacePcm(
              shaped,
              targetSampleRate,
              payload.partSpaces?.[pIdx],
              payload.partIntensities?.[pIdx]
            )
          : { pcm: shaped, gainMult: 1.0 };
        const smoothed = balancePartLoudness(trimAndFadeEdge(spaced.pcm, targetSampleRate));
        if (spaced.gainMult !== 1.0) {
          for (let k = 0; k < smoothed.length; k++) smoothed[k] *= spaced.gainMult;
        }

        // True 3D stereo panning + cinematic double-layer shadow whisper strictly for explicit 'ghost' role!
        const outL = new Float32Array(smoothed.length);
        const outR = new Float32Array(smoothed.length);
        if (isFreeNeural && role === 'ghost' && smoothed.length > 256) {
          const shadow = resampleLinear(resampled, targetSampleRate, Math.round(targetSampleRate * 1.26));
          const shadowDark = applyBiquadFilter(shadow, targetSampleRate, 'lowpass', 1800, 0.72);
          const haas = Math.floor(targetSampleRate * 0.026);
          for (let k = 0; k < smoothed.length; k++) {
            const dry = smoothed[k];
            const shL = k >= haas && k - haas < shadowDark.length ? shadowDark[k - haas] * 0.22 : 0;
            const shR = k < shadowDark.length ? shadowDark[k] * 0.22 : 0;
            // Subtle haunting L/R drift across the sentence
            const drift = 0.28 * Math.sin((2 * Math.PI * k) / Math.max(1, targetSampleRate * 2.4));
            const angle = ((drift + 1) * Math.PI) / 4;
            outL[k] = dry * Math.cos(angle) * 1.25 + shL;
            outR[k] = dry * Math.sin(angle) * 1.25 + shR;
          }
        } else {
          const slotIdx = role === 'male' ? maleCounter++ : role === 'female' ? femaleCounter++ : 0;
          const pan = isFreeNeural ? getStereoPanForRole(role, slotIdx) : 0;
          const angle = ((pan + 1) * Math.PI) / 4;
          const gL = Math.cos(angle) * Math.SQRT2;
          const gR = Math.sin(angle) * Math.SQRT2;
          for (let k = 0; k < smoothed.length; k++) {
            outL[k] = smoothed[k] * gL;
            outR[k] = smoothed[k] * gR;
          }
        }
        stereoParts.push({ left: outL, right: outR });

        if (pIdx < partList.length - 1 && isFreeNeural) {
          // Pure velvety clean silence gap honoring explicit screenplay [PAUSE: Xs] up to 4000ms!
          const pauseMs = payload.partPausesMs?.[pIdx] ?? 280;
          const safePauseMs = Math.max(180, Math.min(4000, pauseMs));
          const gapSamples = Math.floor((targetSampleRate * safePauseMs) / 1000);
          const gap = createRoomToneGap(gapSamples, 0x9e3779b9 + pIdx * 131 + i * 17);
          stereoParts.push({ left: gap, right: gap });
        }
      }
      const compactStereo = concatStereoWithMicroCrossfade(stereoParts, targetSampleRate);
      if (compactStereo.left.length === 0) {
        throw new Error('অডিও ডেটা খালি এসেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }

      const chunkProvider: 'gemini' | 'neural_free' | 'gtts_free' =
        payload.provider === 'neural_free' || payload.provider === 'gtts_free'
          ? payload.provider
          : 'gemini';

      // Store raw un-mastered stereo PCM inside bounded 24-entry LRU cache (safe for mobile RAM!)
      while (ttsChunkCache.size >= MAX_TTS_CACHE_ENTRIES) {
        const oldestKey = ttsChunkCache.keys().next().value;
        if (oldestKey) ttsChunkCache.delete(oldestKey);
        else break;
      }
      ttsChunkCache.set(cacheKey, {
        pcmL: compactStereo.left,
        pcmR: compactStereo.right,
        sampleRate: targetSampleRate,
        provider: chunkProvider,
      });

      // Apply transparent loudness pass on natural neural voices so original human breath & air remain untouched;
      // apply full broadcast EQ/de-esser/compressor when custom studio tone is requested!
      const outPcmL = compactStereo.left.slice();
      const outPcmR = compactStereo.right.slice();
      if (isFreeNeural && outPcmL.length > 32) {
        masterVoicePcm(outPcmL, targetSampleRate, false, studioOptions, !hasCustomStudioTone, true);
        masterVoicePcm(outPcmR, targetSampleRate, false, studioOptions, !hasCustomStudioTone, true);
      } else if (hasCustomStudioTone && outPcmL.length > 32) {
        masterVoicePcm(outPcmL, targetSampleRate, false, studioOptions, false, true);
        masterVoicePcm(outPcmR, targetSampleRate, false, studioOptions, false, true);
      }

      decodedSegments[i] = { left: outPcmL, right: outPcmR };
      completedCount++;
      onProgress(completedCount, plans.length);
    };

    // Sequential fetching prevents upstream 429 bursts while keeping every call fast!
    for (let i = 0; i < plans.length; i++) {
      await processChunk(i);
    }

    const finalSegments = decodedSegments.map(
      (s) => s ?? { left: new Float32Array(0), right: new Float32Array(0) }
    );

    // Smooth connected breath gaps between chunks (honoring explicit screenplay [PAUSE: Xs] & [END: Xs]!)
    const gapSampleCounts = plans.slice(0, -1).map((p, idx) => {
      const prevLast = p.lines[p.lines.length - 1];
      const nextFirst = plans[idx + 1]?.lines[0];
      const nextFirstEmo = nextFirst?.emotion ?? p.lines[0]?.emotion;
      const nextMood = nextFirst?.mood ?? '';
      const speakerSwitches = Boolean(prevLast && nextFirst && prevLast.speaker !== nextFirst.speaker);
      const deepEmotional =
        nextFirstEmo === 'suspense' ||
        nextFirstEmo === 'regret' ||
        nextFirstEmo === 'sad' ||
        nextFirst?.vocalCue === 'sigh' ||
        /sigh_exhaust|agony|crying|regret|loneliness|betrayal|pleading/.test(nextMood);
      const autoSec = deepEmotional ? 0.56 : speakerSwitches ? 0.46 : 0.28;
      const explicitSec = Math.min(
        4.0,
        Math.max((nextFirst?.pauseBeforeMs ?? 0) / 1000, (prevLast?.pauseAfterMs ?? 0) / 1000)
      );
      const sec = Math.max(autoSec, explicitSec);
      return Math.floor(targetSampleRate * sec);
    });
    const lastPlan = plans[plans.length - 1];
    const lastTurn = lastPlan?.lines[lastPlan.lines.length - 1];
    const endingGapSamples =
      lastTurn?.pauseAfterMs && lastTurn.pauseAfterMs >= 400
        ? Math.floor(targetSampleRate * Math.min(4.0, lastTurn.pauseAfterMs / 1000))
        : 0;
    const totalLength =
      finalSegments.reduce((sum, seg) => sum + seg.left.length, 0) +
      gapSampleCounts.reduce((sum, g) => sum + g, 0) +
      endingGapSamples;

    const mergedL = new Float32Array(totalLength);
    const mergedR = new Float32Array(totalLength);
    const chunkAnchors: ChunkAnchor[] = [];
    const sfxEvents: SfxTimelineEvent[] = [];
    let cursor = 0;

    for (let i = 0; i < finalSegments.length; i++) {
      const seg = finalSegments[i];
      const chunkStartSec = cursor / targetSampleRate;
      mergedL.set(seg.left, cursor);
      mergedR.set(seg.right, cursor);
      cursor += seg.left.length;
      const chunkEndSec = cursor / targetSampleRate;

      // Schedule any tagged/auto-detected SFX for lines inside this chunk at realistic positions
      const chunkLines = plans[i].lines;
      const totalCharsInChunk = Math.max(1, chunkLines.reduce((acc, l) => acc + l.text.length, 0));
      let charAcc = 0;
      const chunkBeds: AmbienceSegment[] = [];
      for (const turn of chunkLines) {
        const offsetRatio = charAcc / totalCharsInChunk;
        const turnStart = chunkStartSec + offsetRatio * Math.max(0, chunkEndSec - chunkStartSec);
        const turnDur = (turn.text.length / totalCharsInChunk) * Math.max(0, chunkEndSec - chunkStartSec);
        const sfxId = turn.sfx as SfxId | undefined;
        const bed = resolveAmbienceBedForScene(undefined, sfxId);
        if (bed !== 'none') {
          chunkBeds.push({ bed, startSec: turnStart, endSec: turnStart + turnDur });
        }
        if (
          sfxId &&
          sfxId !== 'none' &&
          sfxId !== 'silence_drop' &&
          sfxId !== 'rain' &&
          sfxId !== 'rain_tin_roof' &&
          sfxId !== 'ocean_waves' &&
          sfxId !== 'waterfall' &&
          sfxId !== 'river_waves'
        ) {
          const stereoPan =
            sfxId === 'birds_morning' ||
            sfxId === 'cuckoo_call' ||
            sfxId === 'rooster_crow' ||
            sfxId === 'owl_hoot' ||
            sfxId === 'fox_howl'
              ? 0.45
              : 0;
          sfxEvents.push({ sfx: sfxId, timeSec: turnStart, gain: 0.9, pan: stereoPan });
        }
        charAcc += turn.text.length;
      }

      if (chunkBeds.length > 0) {
        mixNatureAmbienceIntoStereoBuffers(mergedL, mergedR, targetSampleRate, chunkBeds, 0.16);
      }

      const isLast = i === finalSegments.length - 1;
      const thisGap = isLast ? endingGapSamples : gapSampleCounts[i];
      const endSec = (cursor + (isLast ? thisGap : thisGap * 0.5)) / targetSampleRate;

      chunkAnchors.push({
        lineStart: plans[i].lineStart,
        lineEnd: plans[i].lineEnd,
        startSec: i === 0 ? 0 : chunkAnchors[i - 1].endSec,
        endSec: isLast ? totalLength / targetSampleRate : endSec,
      });

      if (thisGap > 0) {
        const gap = createRoomToneGap(thisGap, 0x7f4a7c15 + i * 257);
        mergedL.set(gap, cursor);
        mergedR.set(gap, cursor);
        cursor += thisGap;
      }
    }

    // Bake realistic procedural SFX (door knock, footsteps, slam, owl, glass break, nature calls, etc.) cleanly into the 3D stereo WAV!
    if (sfxEvents.length > 0) {
      mixSfxIntoStereoBuffers(mergedL, mergedR, targetSampleRate, sfxEvents, 0.24);
    }
    for (let k = 0; k < mergedL.length; k++) {
      if (Math.abs(mergedL[k]) > 0.94) mergedL[k] = Math.sign(mergedL[k]) * 0.94;
      if (Math.abs(mergedR[k]) > 0.94) mergedR[k] = Math.sign(mergedR[k]) * 0.94;
    }

    const blob = encodeStereoWav(mergedL, mergedR, targetSampleRate);
    return {
      blob,
      voiceLabel: `এআই-ভয়েস-${preset.label}.wav`,
      chunkAnchors,
      voiceProvider: resolvedProvider,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('ভয়েস তৈরি বাতিল করা হয়েছে।');
    }
    throw err;
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Safe Bengali script tidier:
 * - Keeps pure Bengali words, conjuncts (ZWJ/ZWNJ), digits, units, and times 100% intact!
 * - Fixes decomposed vowel signs (NFC) and cleans only stray blank spaces & repeated punctuation.
 * (Spoken expansion for 5kg, %, °C, Dr. happens invisibly on the server during voice generation.)
 */
export function polishBengaliScript(raw: string): string {
  return normalizePureBengali(raw)
    .split('\n')
    .map((line) =>
      line
        .replace(/\.{3,}|…+/g, '…')
        .replace(/।{2,}/g, '।')
        .replace(/!{2,}/g, '!')
        .replace(/\?{2,}/g, '?')
        .replace(/[ \t]+([।,?!;:])/g, '$1')
        .replace(/[ \t]{2,}/g, ' ')
        .trim()
    )
    .filter((l, idx, arr) => l.length > 0 || (idx > 0 && arr[idx - 1].length > 0))
    .join('\n')
    .trim();
}

const MAX_AUDITION_CACHE_ENTRIES = 12;
const sampleAuditionCache = new Map<
  string,
  { url: string; provider: 'gemini' | 'neural_free' | 'gtts_free' }
>();

/**
 * Generates (and caches) a crisp 1-sentence sample audition for the selected Bengali voice preset.
 * Respects the active voice engine mode so users hear the real Gemini voice when credits are active!
 */
export async function auditionVoiceSample(
  voiceId: AiVoicePresetId,
  voicePace: VoicePace,
  signal: AbortSignal,
  engineMode: VoiceEngineMode = 'auto'
): Promise<{ url: string; provider: 'gemini' | 'neural_free' | 'gtts_free' }> {
  const preset = AI_VOICE_PRESETS.find((p) => p.id === voiceId) ?? AI_VOICE_PRESETS[0];
  const cacheKey = `${preset.id}|${voicePace}|${engineMode}|${hasOwnKeys() ? loadModelPref() : 'srv'}`;
  const cached = sampleAuditionCache.get(cacheKey);
  if (cached) {
    sampleAuditionCache.delete(cacheKey);
    sampleAuditionCache.set(cacheKey, cached);
    return cached;
  }

  const sampleLines =
    preset.id === 'auto'
      ? [
          'একটি শান্ত বৃষ্টির সন্ধ্যায় জানালায় বসে রইল ছোট্ট রাফি।',
          'মা মৃদু হেসে বললেন, “মন খারাপ কোরো না বাবা, কাল সকালেই সব ঠিক হয়ে যাবে।”',
        ]
      : [
          preset.id === 'bd_nabanita'
            ? 'আসসালামু আলাইকুম, কেমন আছেন? আজ আমি আপনাদের জন্য খুব সুন্দর একটি সাধারণ মানুষের গল্প নিয়ে এসেছি।'
            : preset.id === 'bd_pradeep'
            ? 'আসসালামু আলাইকুম, আজ আমরা খুব স্পষ্ট ও সহজ ভাষায় একটি দারুণ শিক্ষামূলক গল্প শুনব।'
            : preset.id === 'dr_kanto' || preset.id === 'sabina_teacher'
            ? 'আজ আমরা খুব সহজভাবে জানব, একটি ছোট্ট অভ্যাস কীভাবে আমাদের জীবন বদলে দিতে পারে!'
            : preset.id === 'story_sad' || preset.id === 'nadia_soft'
            ? 'মাঝে মাঝে পুরনো দিনগুলোর কথা মনে পড়লে, মনটা নীরবে ভারী হয়ে আসে।'
            : preset.id === 'robin_thriller'
            ? 'সেই গভীর রাতে হঠাৎ দরজার বাইরে কার যেন পায়ের শব্দ শোনা গেল।'
            : 'একটি সুন্দর গ্রামের সকালে নতুন স্বপ্নের গল্প নিয়ে হাজির হয়েছি আজ।',
        ];

  const result = await generateStoryAiVoice({
    lines: sampleLines,
    voiceId: preset.id,
    voicePace,
    engineMode,
    signal,
    onProgress: () => {},
  });
  const url = URL.createObjectURL(result.blob);
  while (sampleAuditionCache.size >= MAX_AUDITION_CACHE_ENTRIES) {
    const oldestKey = sampleAuditionCache.keys().next().value;
    if (!oldestKey) break;
    const oldEntry = sampleAuditionCache.get(oldestKey);
    if (oldEntry) URL.revokeObjectURL(oldEntry.url);
    sampleAuditionCache.delete(oldestKey);
  }
  const entry = { url, provider: result.voiceProvider };
  sampleAuditionCache.set(cacheKey, entry);
  return entry;
}

/**
 * Shared Studio Broadcast Voice Mastering chain (100% browser-local, zero API cost):
 * DC removal -> 85Hz high-pass -> optional gentle room-noise gate -> 3.2kHz presence EQ
 * -> 10.2kHz de-harsh low-pass -> transparent RMS leveling + soft-knee limiter.
 */
export function masterVoicePcm(
  samples: Float32Array,
  sampleRate: number,
  enableNoiseGate = false,
  studioOptions?: VoiceStudioOptions,
  transparentNatural = false,
  skipRmsNormalize = false
): void {
  if (samples.length < 32) return;
  const tonePreset: VoiceTonePreset = studioOptions?.tonePreset ?? 'natural';
  const bassDb =
    Math.max(0, Math.min(4, studioOptions?.bassBoost ?? 0)) +
    (tonePreset === 'radio' ? 2.4 : tonePreset === 'cinema' ? 1.6 : 0);
  // Zero artificial 3.2kHz harsh boost on 'natural' mode so real human vocal warmth stays untouched!
  const clarityDb =
    Math.max(0, Math.min(4, studioOptions?.clarityBoost ?? 0)) +
    (tonePreset === 'radio' ? 1.1 : tonePreset === 'cinema' ? 0.5 : 0);

  // 0) DC offset removal (eliminates cheap mic electrical hum)
  let dcSum = 0;
  for (let k = 0; k < samples.length; k++) dcSum += samples[k];
  const dcOffset = dcSum / samples.length;
  if (Math.abs(dcOffset) > 0.0005) {
    for (let k = 0; k < samples.length; k++) samples[k] -= dcOffset;
  }

  const applyBiquad = (
    data: Float32Array,
    b0: number,
    b1: number,
    b2: number,
    a1: number,
    a2: number
  ) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let k = 0; k < data.length; k++) {
      const x0 = data[k];
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
      data[k] = y0;
    }
  };

  // 1) Gentle sub-rumble high-pass (45Hz in transparent natural mode preserves full warm chest resonance!)
  {
    const hpFreq = transparentNatural ? 45 : 65;
    const w0 = (2 * Math.PI * hpFreq) / sampleRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 0.707);
    const a0 = 1 + alpha;
    applyBiquad(
      samples,
      ((1 + cosW) / 2) / a0,
      -(1 + cosW) / a0,
      ((1 + cosW) / 2) / a0,
      (-2 * cosW) / a0,
      (1 - alpha) / a0
    );
  }

  // Transparent Natural mode keeps 100% of original neural crispness, breath tails,
  // and warm Bengali vocal air — zero gating, zero de-esser dulling, zero low-pass smear!
  // Only DC removal, 45Hz rumble cleanup, and smooth RMS leveling + soft true-peak ceiling run below.

  // Full studio EQ/de-esser/compressor/room-space only when custom tone preset is selected
  if (!transparentNatural) {

  // 2) Optional gentle downward noise expander for mic / uploaded recordings
  // Softly attenuates room hiss during quiet pauses without clipping soft Bengali consonants!
  if (enableNoiseGate) {
    const win = Math.max(1, Math.floor(sampleRate * 0.025));
    const blockRms: number[] = [];
    for (let pos = 0; pos < samples.length; pos += win) {
      const end = Math.min(samples.length, pos + win);
      let sq = 0;
      for (let k = pos; k < end; k++) sq += samples[k] * samples[k];
      blockRms.push(Math.sqrt(sq / Math.max(1, end - pos)));
    }
    const sorted = [...blockRms].sort((a, b) => a - b);
    const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] ?? 0.004;
    const gateThresh = Math.max(0.008, Math.min(0.045, noiseFloor * 2.2));
    const attack = 1 - Math.exp(-1 / (sampleRate * 0.008));
    const release = 1 - Math.exp(-1 / (sampleRate * 0.16));
    let gateEnv = 0;
    let gateGain = 1.0;
    for (let k = 0; k < samples.length; k++) {
      const a = Math.abs(samples[k]);
      gateEnv = a > gateEnv ? gateEnv + (a - gateEnv) * attack : gateEnv + (a - gateEnv) * release;
      const target = gateEnv < gateThresh ? Math.max(0.18, gateEnv / gateThresh) : 1.0;
      gateGain += (target - gateGain) * (target > gateGain ? attack : release * 0.6);
      samples[k] *= gateGain;
    }
  }

  // 2.5) Warm low-shelf / bell @ 185Hz for deep radio/documentary chest resonance
  if (bassDb > 0.1) {
    const A = Math.pow(10, bassDb / 40);
    const w0 = (2 * Math.PI * 185) / sampleRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 0.85);
    const a0 = 1 + alpha / A;
    applyBiquad(
      samples,
      (1 + alpha * A) / a0,
      (-2 * cosW) / a0,
      (1 - alpha * A) / a0,
      (-2 * cosW) / a0,
      (1 - alpha / A) / a0
    );
  }

  // 3) Presence peaking EQ @ 3.2kHz ONLY when requested (prevents tinny/metallic sound on natural voices!)
  if (clarityDb > 0.1) {
    const A = Math.pow(10, clarityDb / 40);
    const w0 = (2 * Math.PI * 3200) / sampleRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 1.05);
    const a0 = 1 + alpha / A;
    applyBiquad(
      samples,
      (1 + alpha * A) / a0,
      (-2 * cosW) / a0,
      (1 - alpha * A) / a0,
      (-2 * cosW) / a0,
      (1 - alpha / A) / a0
    );
  }

  // 3.3) Gentle dynamic Bengali De-Esser (tames sharp স/শ/ষ/ছ/চ sibilance around 5.5–8.2kHz)
  if (sampleRate >= 16000) {
    const center = Math.min(sampleRate * 0.36, 6600);
    const w0 = (2 * Math.PI * center) / sampleRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 1.4);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const b1 = 0;
    const b2 = -alpha / a0;
    const a1 = (-2 * cosW) / a0;
    const a2 = (1 - alpha) / a0;
    const atk = 1 - Math.exp(-1 / (sampleRate * 0.002));
    const rel = 1 - Math.exp(-1 / (sampleRate * 0.045));
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    let sibEnv = 0;
    let broadEnv = 0;
    for (let k = 0; k < samples.length; k++) {
      const x0 = samples[k];
      const sib = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = sib;
      const aSib = Math.abs(sib);
      const aBroad = Math.abs(x0);
      sibEnv += (aSib - sibEnv) * (aSib > sibEnv ? atk : rel);
      broadEnv += (aBroad - broadEnv) * (aBroad > broadEnv ? atk * 0.5 : rel * 0.5);
      // Only attenuate when harsh sibilance spikes strongly above surrounding speech energy
      const ratio = sibEnv / Math.max(0.012, broadEnv);
      if (ratio > 0.34) {
        const excess = Math.min(1.0, (ratio - 0.34) * 1.6);
        samples[k] = x0 - sib * excess * 0.42;
      }
    }
  }

  // 3.5) Subtle cinematic early-reflection room space (zero mud, pure warm documentary depth!)
  if (tonePreset === 'cinema') {
    const dry = samples.slice();
    const taps = [
      { delaySec: 0.028, gain: 0.11 },
      { delaySec: 0.053, gain: 0.075 },
      { delaySec: 0.086, gain: 0.045 },
    ];
    for (const tap of taps) {
      const d = Math.floor(sampleRate * tap.delaySec);
      if (d <= 0 || d >= samples.length) continue;
      for (let k = d; k < samples.length; k++) {
        samples[k] += dry[k - d] * tap.gain;
      }
    }
  }

  // 4) Air-safe gentle low-pass (16.5kHz on 44.1/48kHz studio mics, 11.4kHz on 24kHz TTS)
  {
    const cutoff = Math.min(sampleRate * 0.46, sampleRate >= 40000 ? 16500 : 11400);
    const w0 = (2 * Math.PI * cutoff) / sampleRate;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * 0.707);
    const a0 = 1 + alpha;
    applyBiquad(
      samples,
      ((1 - cosW) / 2) / a0,
      (1 - cosW) / a0,
      ((1 - cosW) / 2) / a0,
      (-2 * cosW) / a0,
      (1 - alpha) / a0
    );
  }

  // 4.5) Smooth Broadcast Optical Compressor (~2.2:1 ratio, musical 15ms attack / 140ms release)
  // Balances whispers and loud emotional peaks so every syllable shines on phone speakers!
  {
    const atk = 1 - Math.exp(-1 / (sampleRate * 0.015));
    const rel = 1 - Math.exp(-1 / (sampleRate * 0.14));
    const thresh = 0.22;
    let env = 0;
    for (let k = 0; k < samples.length; k++) {
      const av = Math.abs(samples[k]);
      env += (av - env) * (av > env ? atk : rel);
      if (env > thresh) {
        const compressed = thresh + (env - thresh) * 0.45;
        samples[k] *= compressed / env;
      }
    }
  }
  } // end !transparentNatural

  // 5) Transparent YouTube/Reels loudness leveling (~-15.5 LUFS) + gentle 0.88 soft-knee true-peak ceiling
  if (skipRmsNormalize) {
    for (let k = 0; k < samples.length; k++) {
      let s = samples[k];
      const mag = Math.abs(s);
      if (mag > 0.88) {
        const excess = (mag - 0.88) / 0.25;
        const limited = 0.88 + 0.06 * (excess / (1 + excess));
        s = s < 0 ? -limited : limited;
      }
      samples[k] = Math.max(-0.94, Math.min(0.94, s));
    }
    return;
  }
  let sumSq = 0;
  let peak = 0.001;
  for (let k = 0; k < samples.length; k++) {
    const v = samples[k];
    sumSq += v * v;
    const av = Math.abs(v);
    if (av > peak) peak = av;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  const rmsGain = rms > 0.005 ? 0.168 / rms : 1.0;
  const maxPeakGain = 0.93 / peak;
  const gain = Math.min(2.4, rmsGain, maxPeakGain * 1.05);
  for (let k = 0; k < samples.length; k++) {
    let s = samples[k] * gain;
    const mag = Math.abs(s);
    if (mag > 0.88) {
      const excess = (mag - 0.88) / 0.25;
      const limited = 0.88 + 0.06 * (excess / (1 + excess));
      s = s < 0 ? -limited : limited;
    }
    samples[k] = Math.max(-0.94, Math.min(0.94, s));
  }
}

/**
 * Enhances ANY uploaded MP3/WAV/M4A, mic recording, or external free AI voice-clone file
 * into a crisp, noise-reduced, broadcast-loud 24kHz mono WAV completely offline in the browser!
 */
export async function enhanceAudioBlobToStudioWav(
  sourceBlob: Blob,
  studioOptions?: VoiceStudioOptions
): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('আপনার ব্রাউজারে অডিও প্রসেসিং সুবিধা নেই।');
  }
  const ctx = new AudioCtx();
  try {
    const arr = await sourceBlob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    const mono = mixDownToMono(decoded);
    // Preserve native 44.1/48kHz clarity on studio mics & external voice files!
    const targetRate = Math.min(48000, Math.max(24000, decoded.sampleRate));
    const pcm = resampleLinear(mono, decoded.sampleRate, targetRate);
    masterVoicePcm(pcm, targetRate, true, studioOptions);
    return encodeMonoWav(pcm, targetRate);
  } finally {
    try {
      await ctx.close();
    } catch {
      // ignore close errors
    }
  }
}
