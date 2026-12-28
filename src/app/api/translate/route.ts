import { NextRequest, NextResponse } from 'next/server';

const LANG_MAP: Record<string, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
};

export async function POST(req: NextRequest) {
  try {
    const { texts, targetLang } = await req.json();
    const tl = LANG_MAP[targetLang] || 'en';

    if (!Array.isArray(texts) || texts.length === 0) {
      return NextResponse.json({ translations: {} });
    }

    const uniqueTexts = Array.from(
      new Set(texts.filter((t) => typeof t === 'string' && t.trim().length > 0))
    );
    const translations: Record<string, string> = {};

    await Promise.all(
      uniqueTexts.map(async (text) => {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
            tl
          )}&dt=t&q=${encodeURIComponent(text)}`;
          const res = await fetch(url);
          if (!res.ok) {
            translations[text] = text;
            return;
          }
          const data = await res.json();
          const translated = Array.isArray(data?.[0])
            ? data[0].map((chunk: any) => chunk?.[0] || '').join('')
            : text;
          translations[text] = translated || text;
        } catch {
          translations[text] = text;
        }
      })
    );

    return NextResponse.json({ translations });
  } catch {
    return NextResponse.json({ translations: {} });
  }
}
