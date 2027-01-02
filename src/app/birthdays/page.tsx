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
};

const birthdayDateValue = (month: number, day: number) =>
  `2000-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const compareBirthdays = (a: FamilyBirthday, b: FamilyBirthday) =>
  a.birth_month - b.birth_month || a.birth_day - b.birth_day;

export default function BirthdaysPage() {
  const [birthdays, setBirthdays] = useState<FamilyBirthday[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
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
      .select('id, name, birth_month, birth_day')
      .order('birth_month')
      .order('birth_day');
    if (error) {
      setMessage(`Birthday list unavailable: ${error.message}. Apply supabase-birthdays-migration.sql.`);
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
    setEditingBirthdayId(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const [, month, day] = date.split('-').map(Number);
    if (!trimmedName || !month || !day) {
      setMessage('Enter a family member name and birthday.');
      return;
    }

    const wasEditing = editingBirthdayId !== null;
    setBusy(true);
    setMessage('');
    const result = wasEditing
      ? await supabase.from('family_birthdays').update({ name: trimmedName, birth_month: month, birth_day: day }).eq('id', editingBirthdayId).select('id, name, birth_month, birth_day').single()
      : await supabase.from('family_birthdays').insert({ name: trimmedName, birth_month: month, birth_day: day }).select('id, name, birth_month, birth_day').single();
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
        <p className="text-xs text-slate-500">Birthdays repeat yearly. Only the month and day are stored; all signed-in family members can see them on the calendar.</p>
        {message && <p role={message.startsWith('Could not') || message.startsWith('Birthday list unavailable') ? 'alert' : 'status'} className={`text-sm ${message.startsWith('Could not') || message.startsWith('Birthday list unavailable') ? 'text-red-700' : 'text-blue-700'}`}>{message}</p>}
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
          <input
            required
            maxLength={60}
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Family member name"
            aria-label="Family member name"
            className="border rounded-lg p-2 text-sm"
          />
          <input
            required
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            aria-label="Birthday date"
            className="border rounded-lg p-2 text-sm"
          />
          <button type="submit" disabled={busy} className="bg-blue-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium">
            {busy ? 'Saving…' : editingBirthdayId ? 'Update Birthday' : 'Add Birthday'}
          </button>
          {editingBirthdayId && <button type="button" onClick={resetForm} className="text-sm underline sm:col-span-3">Cancel edit</button>}
        </form>
        <div className="divide-y">
          {birthdays.map(birthday => (
            <div key={birthday.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <span><span className="mr-1" aria-hidden="true">🎂</span>{birthday.name} <span className="text-slate-500">· {new Date(2000, birthday.birth_month - 1, birthday.birth_day, 12).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}</span></span>
              <span className="flex shrink-0 gap-2">
                <button type="button" onClick={() => { setEditingBirthdayId(birthday.id); setName(birthday.name); setDate(birthdayDateValue(birthday.birth_month, birthday.birth_day)); setMessage(''); }} className="text-blue-700">Edit</button>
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
