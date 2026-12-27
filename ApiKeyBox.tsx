import { useState } from 'react';
import { KeyRound, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import {
  getOwnKeyLastError,
  loadModelPref,
  loadOwnKeys,
  OwnTtsModelPref,
  saveModelPref,
  saveOwnKeys,
  testGeminiKey,
} from '../utils/geminiDirect';

const bn = (n: number) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export function ApiKeyBox({ disabled }: { disabled?: boolean }) {
  const [keys, setKeys] = useState<string[]>(() => {
    const saved = loadOwnKeys();
    return saved.length ? saved : [''];
  });
  const [status, setStatus] = useState<Record<number, string>>({});
  const [show, setShow] = useState(false);
  const [model, setModel] = useState<OwnTtsModelPref>(loadModelPref);
  const [saveFailed, setSaveFailed] = useState(false);
  const count = keys.filter((k) => k.trim()).length;
  const lastError = getOwnKeyLastError();

  const update = (next: string[]) => {
    setKeys(next);
    setStatus({});
    setSaveFailed(!saveOwnKeys(next));
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-300 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <KeyRound className="h-3.5 w-3.5" />
          আমার Gemini API কী
        </span>
        <span className={`text-[11px] font-semibold ${count ? 'text-emerald-700' : 'text-slate-500'}`}>
          {count ? `${bn(count)}টি কী যুক্ত` : 'কোনো কী নেই'}
        </span>
      </div>

      {keys.map((key, i) => (
        <div key={i} className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <input
              type={show ? 'text' : 'password'}
              value={key}
              disabled={disabled}
              autoComplete="off"
              spellCheck={false}
              aria-label={`API কী ${i + 1}`}
              placeholder={`কী ${bn(i + 1)} এখানে পেস্ট করুন`}
              onChange={(e) => update(keys.map((k, j) => (j === i ? e.target.value : k)))}
              className="min-h-[36px] min-w-0 flex-1 rounded-md border border-slate-200 px-2 text-xs"
            />
            <button
              type="button"
              disabled={disabled || !key.trim()}
              onClick={async () => {
                setStatus((s) => ({ ...s, [i]: 'যাচাই হচ্ছে...' }));
                const result = await testGeminiKey(key);
                setStatus((s) => ({ ...s, [i]: result }));
              }}
              className="min-h-[36px] rounded-md border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 disabled:opacity-40"
            >
              যাচাই
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label={`কী ${i + 1} মুছুন`}
              onClick={() => update(keys.length > 1 ? keys.filter((_, j) => j !== i) : [''])}
              className="min-h-[36px] rounded-md border border-slate-200 px-2 text-rose-600 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {status[i] && <span className="text-[11px] text-slate-600">{status[i]}</span>}
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={disabled || keys.length >= 10}
            onClick={() => setKeys([...keys, ''])}
            className="flex min-h-[32px] items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            <Plus className="h-3 w-3" /> আরেকটি কী
          </button>
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700"
          >
            {show ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {show ? 'লুকান' : 'দেখুন'}
          </button>
        </div>
        <select
          value={model}
          disabled={disabled}
          aria-label="ভয়েস মডেল"
          onChange={(e) => {
            const v = e.target.value as OwnTtsModelPref;
            setModel(v);
            saveModelPref(v);
          }}
          className="min-h-[32px] rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900"
        >
          <option value="auto">অটো (3.8 Flash, তারপর Lite)</option>
          <option value="flash">Gemini 3.8 Flash TTS</option>
          <option value="lite">Gemini 3.8 Flash-Lite TTS</option>
        </select>
      </div>

      {saveFailed && <p className="text-[11px] text-rose-700">এই ব্রাউজারে কী সেভ করা যাচ্ছে না।</p>}
      {lastError && <p className="text-[11px] text-rose-700">শেষ সমস্যা: {lastError}</p>}
      <p className="text-[11px] leading-relaxed text-slate-600">
        কী শুধু এই ডিভাইসে সেভ থাকে, তাই অন্যের ফোন বা কম্পিউটারে দেবেন না। Google-এর সীমা প্রতি
        প্রজেক্টে ধরা হয়: একই প্রজেক্টের একাধিক কী দিলে সীমা বাড়বে না।
      </p>
    </div>
  );
}
