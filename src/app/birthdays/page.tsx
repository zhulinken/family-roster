'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type FamilyBirthday = {
  id: string;
  name: string;
  birth_month: number;
  birth_day: number;
  is_lunar: boolean;
  is_leap_month: boolean;
};

type BirthdayCalendar = 'solar' | 'lunar';

const lunarMonthNames = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
const lunarDayNames = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const birthdayDateValue = (month: number, day: number) =>
  `2000-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const compareBirthdays = (a: FamilyBirthday, b: FamilyBirthday) =>
  Number(a.is_lunar) - Number(b.is_lunar) || a.birth_month - b.birth_month || a.birth_day - b.birth_day;

export default function BirthdaysPage() {
  const [birthdays, setBirthdays] = useState<FamilyBirthday[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [calendar, setCalendar] = useState<BirthdayCalendar>('solar');
  const [lunarMonth, setLunarMonth] = useState('1');
  const [lunarDay, setLunarDay] = useState('1');
  const [isLeapMonth, setIsLeapMonth] = useState(false);
  const [editingBirthdayId, setEditingBirthdayId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  const loadBirthdays = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login');
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('can_manage_users')
      .eq('id', session.user.id)
      .single();
    if (profileError) {
      setMessage(`Could not verify admin access: ${profileError.message}`);
      setLoading(false);
      return;
    }
    if (!profile?.can_manage_users) {
      router.replace('/');
      return;
    }
    setAuthorized(true);

    const { data, error } = await supabase
      .from('family_birthdays')
      .select('id, name, birth_month, birth_day, is_lunar, is_leap_month')
      .order('birth_month')
      .order('birth_day');
    if (error) {
      setMessage(`Birthday list unavailable: ${error.message}. Apply supabase-birthdays-migration.sql for a missing table, or supabase-lunar-birthdays-migration.sql to upgrade an existing birthday table.`);
    } else {
      setBirthdays(data || []);
      setMessage('');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadBirthdays();
  }, []);

  const resetForm = () => {
    setName('');
    setDate('');
    setCalendar('solar');
    setLunarMonth('1');
    setLunarDay('1');
    setIsLeapMonth(false);
    setEditingBirthdayId(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const [, solarMonth, solarDay] = date.split('-').map(Number);
    const month = calendar === 'lunar' ? Number(lunarMonth) : solarMonth;
    const day = calendar === 'lunar' ? Number(lunarDay) : solarDay;
    if (!trimmedName || !month || !day) {
      setMessage('Enter a family member name and birthday.');
      return;
    }
    if (calendar === 'lunar' && (month < 1 || month > 12 || day < 1 || day > 30)) {
      setMessage('Choose a valid lunar month and day.');
      return;
    }

    const wasEditing = editingBirthdayId !== null;
    setBusy(true);
    setMessage('');
    const birthdayFields = {
      name: trimmedName,
      birth_month: month,
      birth_day: day,
      is_lunar: calendar === 'lunar',
      is_leap_month: calendar === 'lunar' && isLeapMonth,
    };
    const result = wasEditing
      ? await supabase.from('family_birthdays').update(birthdayFields).eq('id', editingBirthdayId).select('id, name, birth_month, birth_day, is_lunar, is_leap_month').single()
      : await supabase.from('family_birthdays').insert(birthdayFields).select('id, name, birth_month, birth_day, is_lunar, is_leap_month').single();
    if (result.error) {
      setMessage(`Could not save birthday: ${result.error.message}`);
      setBusy(false);
      return;
    }

    const savedBirthday: FamilyBirthday = result.data;
    setBirthdays(current => (wasEditing
      ? current.map(birthday => birthday.id === savedBirthday.id ? savedBirthday : birthday)
      : [...current, savedBirthday]).sort(compareBirthdays));
    resetForm();
    setMessage(wasEditing ? 'Birthday updated.' : 'Birthday added.');
    setBusy(false);
  };

  const handleDelete = async (birthday: FamilyBirthday) => {
    if (!confirm(`Delete ${birthday.name}'s birthday?`)) return;
    const { error } = await supabase.from('family_birthdays').delete().eq('id', birthday.id).select('id').single();
    if (error) {
      setMessage(`Could not delete birthday: ${error.message}`);
      return;
    }
    setBirthdays(current => current.filter(item => item.id !== birthday.id));
    setMessage('Birthday deleted.');
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading birthdays…</div>;
  if (!authorized) return null;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6 pb-16">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">🎂 Family Birthdays</h1>
        <Link href="/" className="text-sm text-blue-600 font-medium">← Back to Roster</Link>
      </div>
      <section className="bg-white p-4 rounded-xl border space-y-4">
        <p className="text-xs text-slate-500">Birthdays repeat yearly. Choose 阳历 or 农历; lunar birthdays appear on their converted Gregorian calendar date. A leap-month birthday uses the regular lunar month when that leap month does not occur, and lunar day 30 uses day 29 when the month is shorter.</p>
        {message && <p role={message.startsWith('Could not') || message.startsWith('Birthday list unavailable') ? 'alert' : 'status'} className={`text-sm ${message.startsWith('Could not') || message.startsWith('Birthday list unavailable') ? 'text-red-700' : 'text-blue-700'}`}>{message}</p>}
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            required
            maxLength={60}
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Family member name"
            aria-label="Family member name"
            className="border rounded-lg p-2 text-sm sm:col-span-2"
          />
          <select
            value={calendar}
            onChange={e => setCalendar(e.target.value as BirthdayCalendar)}
            aria-label="Birthday calendar"
            className="border rounded-lg p-2 text-sm"
          >
            <option value="solar">阳历 Gregorian</option>
            <option value="lunar">农历 Chinese lunar</option>
          </select>
          {calendar === 'solar' ? (
            <input
              required
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              aria-label="Gregorian birthday date"
              className="border rounded-lg p-2 text-sm"
            />
          ) : (
            <>
              <select value={lunarMonth} onChange={e => setLunarMonth(e.target.value)} aria-label="Lunar birth month" className="border rounded-lg p-2 text-sm">
                {lunarMonthNames.map((monthName, index) => <option key={monthName} value={index + 1}>{monthName}</option>)}
              </select>
              <select value={lunarDay} onChange={e => setLunarDay(e.target.value)} aria-label="Lunar birth day" className="border rounded-lg p-2 text-sm">
                {lunarDayNames.map((dayName, index) => <option key={dayName} value={index + 1}>{dayName}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={isLeapMonth} onChange={e => setIsLeapMonth(e.target.checked)} />
                Leap month (闰月)
              </label>
            </>
          )}
          <button type="submit" disabled={busy} className="bg-blue-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium sm:col-span-2">
            {busy ? 'Saving…' : editingBirthdayId ? 'Update Birthday' : 'Add Birthday'}
          </button>
          {editingBirthdayId && <button type="button" onClick={resetForm} className="text-sm underline sm:col-span-2">Cancel edit</button>}
        </form>
        <div className="divide-y">
          {birthdays.map(birthday => (
            <div key={birthday.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="mr-1" aria-hidden="true">🎂</span>{birthday.name}
                <span className="text-slate-500"> · {birthday.is_lunar
                  ? `农历${birthday.is_leap_month ? '闰' : ''}${lunarMonthNames[birthday.birth_month - 1]}${lunarDayNames[birthday.birth_day - 1]}`
                  : `阳历 ${new Date(2000, birthday.birth_month - 1, birthday.birth_day, 12).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}`}</span>
              </span>
              <span className="flex shrink-0 gap-2">
                <button type="button" onClick={() => {
                  setEditingBirthdayId(birthday.id);
                  setName(birthday.name);
                  setCalendar(birthday.is_lunar ? 'lunar' : 'solar');
                  setDate(birthday.is_lunar ? '' : birthdayDateValue(birthday.birth_month, birthday.birth_day));
                  setLunarMonth(String(birthday.birth_month));
                  setLunarDay(String(birthday.birth_day));
                  setIsLeapMonth(birthday.is_leap_month);
                  setMessage('');
                }} className="text-blue-700">Edit</button>
                <button type="button" onClick={() => handleDelete(birthday)} className="text-red-600">Delete</button>
              </span>
            </div>
          ))}
          {birthdays.length === 0 && !message.startsWith('Birthday list unavailable') && <p className="text-sm text-slate-400 py-2">No birthdays added yet.</p>}
        </div>
      </section>
    </div>
  );
}
