'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FacePicker, ColorStudio } from '@/components/RosterDesign';
import { supabase } from '@/lib/supabase';

type RolePreset = 'read_only' | 'roster_user' | 'admin';

type Profile = {
  id: string;
  username: string;
  display_name: string;
  display_name_zh?: string | null;
  avatar_icon?: string | null;
  role: RolePreset;
  can_manage_own_shifts: boolean;
  can_manage_all_shifts: boolean;
  can_manage_users: boolean;
  color: string;
};

type FamilyBirthday = {
  id: string;
  name: string;
  birth_month: number;
  birth_day: number;
};

const ROLE_PRESETS: Record<RolePreset, { label: string; own: boolean; all: boolean; users: boolean }> = {
  read_only: { label: '1. Read Only User', own: false, all: false, users: false },
  roster_user: { label: '2. Own Roster (Create/Edit/Delete)', own: true, all: false, users: false },
  admin: { label: '3. Admin (Full Control)', own: true, all: true, users: true },
};

export default function AdminPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [token, setToken] = useState('');
  const [myId, setMyId] = useState('');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [chineseName, setChineseName] = useState('');
  const [avatarIcon, setAvatarIcon] = useState('👤');
  const [editingIdentity, setEditingIdentity] = useState<string | null>(null);
  const [identityName, setIdentityName] = useState('');
  const [identityChinese, setIdentityChinese] = useState('');
  const [identityIcon, setIdentityIcon] = useState('👤');
  const [identityColor, setIdentityColor] = useState('#78916D');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RolePreset>('roster_user');
  const [canOwn, setCanOwn] = useState(true);
  const [canAll, setCanAll] = useState(false);
  const [canUsers, setCanUsers] = useState(false);
  const [color, setColor] = useState('#ec4899');
  const [msg, setMsg] = useState('');
  const [birthdays, setBirthdays] = useState<FamilyBirthday[]>([]);
  const [birthdayName, setBirthdayName] = useState('');
  const [birthdayDate, setBirthdayDate] = useState('');
  const [editingBirthdayId, setEditingBirthdayId] = useState<string | null>(null);
  const [birthdayBusy, setBirthdayBusy] = useState(false);
  const [birthdayMessage, setBirthdayMessage] = useState('');
  const router = useRouter();

  const loadData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.push('/login');
    setToken(session.access_token);
    setMyId(session.user.id);

    const { data: me } = await supabase
      .from('profiles')
      .select('can_manage_users')
      .eq('id', session.user.id)
      .single();

    if (!me?.can_manage_users) return router.push('/');

    const [{ data }, { data: birthdayData, error: birthdayError }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('family_birthdays').select('id, name, birth_month, birth_day').order('birth_month').order('birth_day'),
    ]);
    if (data) setProfiles(data);
    if (birthdayError) {
      setBirthdayMessage(`Birthday list unavailable: ${birthdayError.message}. Apply supabase-birthdays-migration.sql.`);
    } else {
      setBirthdays(birthdayData || []);
      setBirthdayMessage('');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePresetChange = (newRole: RolePreset) => {
    setRole(newRole);
    setCanOwn(ROLE_PRESETS[newRole].own);
    setCanAll(ROLE_PRESETS[newRole].all);
    setCanUsers(ROLE_PRESETS[newRole].users);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        username,
        password,
        display_name: displayName,
        display_name_zh: chineseName.trim() || null,
        avatar_icon: avatarIcon,
        role,
        can_manage_own_shifts: canOwn,
        can_manage_all_shifts: canAll,
        can_manage_users: canUsers,
        color,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setMsg(`Error: ${data.error}`);

    setUsername('');
    setDisplayName('');
    setChineseName('');
    setAvatarIcon('👤');
    setPassword('');
    setMsg('User created successfully.');
    loadData();
  };

  const updateUserPrivileges = async (updated: Profile) => {
    await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(updated),
    });
    loadData();
  };

  const handleExistingPresetChange = (p: Profile, newRole: RolePreset) => {
    const preset = ROLE_PRESETS[newRole];
    updateUserPrivileges({
      ...p,
      role: newRole,
      can_manage_own_shifts: preset.own,
      can_manage_all_shifts: preset.all,
      can_manage_users: preset.users,
    });
  };

  const handleResetPassword = async (id: string) => {
    const newPassword = prompt('Enter new password (min 6 characters):');
    if (!newPassword) return;
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id, password: newPassword }),
    });
    if (res.ok) alert('Password updated.');
  };

  const handleDeleteUser = async (id: string, name: string) => {
    if (!confirm(`Delete user "${name}" and all their shifts?`)) return;
    const res = await fetch('/api/admin/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error);
    loadData();
  };

  const resetBirthdayForm = () => {
    setBirthdayName('');
    setBirthdayDate('');
    setEditingBirthdayId(null);
  };

  const handleSaveBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = birthdayName.trim();
    const [, month, day] = birthdayDate.split('-').map(Number);
    if (!name || !month || !day) {
      setBirthdayMessage('Enter a family member name and birthday.');
      return;
    }

    setBirthdayBusy(true);
    setBirthdayMessage('');
    const result = editingBirthdayId
      ? await supabase.from('family_birthdays').update({ name, birth_month: month, birth_day: day }).eq('id', editingBirthdayId).select('id').single()
      : await supabase.from('family_birthdays').insert({ name, birth_month: month, birth_day: day }).select('id').single();
    if (result.error) {
      setBirthdayMessage(`Could not save birthday: ${result.error.message}`);
      setBirthdayBusy(false);
      return;
    }
    resetBirthdayForm();
    await loadData();
    setBirthdayMessage(editingBirthdayId ? 'Birthday updated.' : 'Birthday added.');
    setBirthdayBusy(false);
  };

  const handleDeleteBirthday = async (birthday: FamilyBirthday) => {
    if (!confirm(`Delete ${birthday.name}'s birthday?`)) return;
    const { error } = await supabase.from('family_birthdays').delete().eq('id', birthday.id).select('id').single();
    if (error) {
      setBirthdayMessage(`Could not delete birthday: ${error.message}`);
      return;
    }
    setBirthdays(current => current.filter(item => item.id !== birthday.id));
    setBirthdayMessage('Birthday deleted.');
  };

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6 pb-16">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">User & Privilege Control</h1>
        <Link href="/" className="text-sm text-blue-600 font-medium">← Back to Roster</Link>
      </div>

      <form onSubmit={handleAddUser} className="bg-white p-4 rounded-xl border space-y-4">
        <h2 className="font-semibold">Add New User</h2>
        {msg && <p className="text-sm text-blue-600">{msg}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            placeholder="Username (login)"
            required
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="border rounded-lg p-2 text-sm"
          />
          <input
            placeholder="Display Name (e.g. Wife)"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="border rounded-lg p-2 text-sm"
          />
          <input placeholder="Chinese display name (中文名称)" maxLength={60} value={chineseName} onChange={e => setChineseName(e.target.value)} className="border rounded-lg p-2 text-sm" />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border rounded-lg p-2 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => handlePresetChange(e.target.value as RolePreset)}
              className="border rounded-lg p-2 text-sm flex-1"
            >
              <option value="read_only">1. Read Only User</option>
              <option value="roster_user">2. Own Roster Manager</option>
              <option value="admin">3. Admin</option>
            </select>
            <span className="text-xs font-semibold" style={{color}}>●</span>
          </div>
        </div>

        <div className="space-y-3"><div className="text-sm font-semibold">Choose avatar</div><FacePicker value={avatarIcon} onChange={setAvatarIcon} /><ColorStudio value={color} onChange={setColor} /></div>
        <div className="bg-slate-50 p-3 rounded-lg space-y-2 text-xs">
          <p className="font-semibold text-slate-600">Custom Privileges:</p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={canOwn} onChange={(e) => setCanOwn(e.target.checked)} />
            Create, edit & delete their own shifts
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={canAll} onChange={(e) => setCanAll(e.target.checked)} />
            Create, edit & delete everyone&apos;s shifts
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={canUsers} onChange={(e) => setCanUsers(e.target.checked)} />
            Admin access (add, edit & delete users/privileges)
          </label>
        </div>

        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium">
          Create User
        </button>
      </form>

      <div className="bg-white p-4 rounded-xl border space-y-4">
        <h2 className="font-semibold">Manage Existing Users</h2>
        <div className="divide-y space-y-4">
          {profiles.map((p) => (
            <div key={p.id} className="pt-4 first:pt-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button type="button" title="Edit identity, avatar and colour" onClick={() => { setEditingIdentity(p.id); setIdentityName(p.display_name); setIdentityChinese(p.display_name_zh || ''); setIdentityIcon(p.avatar_icon || '👤'); setIdentityColor(p.color); }} className="flex items-center gap-1 rounded-lg border p-1.5"><span className="text-xl">{p.avatar_icon || '👤'}</span><span className="h-4 w-4 rounded-full" style={{backgroundColor:p.color}} />✎</button>
                  <div>
                    <p className="font-medium text-sm">{p.display_name}</p>
                    {p.display_name_zh && <p className="text-xs text-slate-600">{p.display_name_zh}</p>}
                    <p className="text-xs text-slate-500">@{p.username}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={p.role}
                    onChange={(e) => handleExistingPresetChange(p, e.target.value as RolePreset)}
                    className="border rounded-lg p-1.5 text-xs"
                  >
                    <option value="read_only">1. Read Only</option>
                    <option value="roster_user">2. Own Roster</option>
                    <option value="admin">3. Admin</option>
                  </select>
                  <button
                    onClick={() => handleResetPassword(p.id)}
                    className="text-xs border px-2 py-1.5 rounded-lg hover:bg-slate-50"
                  >
                    Reset PW
                  </button>
                  {p.id !== myId && (
                    <button
                      onClick={() => handleDeleteUser(p.id, p.display_name)}
                      className="text-xs text-red-600 border border-red-200 px-2 py-1.5 rounded-lg hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs bg-slate-50 p-2.5 rounded-lg">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={p.can_manage_own_shifts}
                    onChange={(e) =>
                      updateUserPrivileges({ ...p, can_manage_own_shifts: e.target.checked })
                    }
                  />
                  Own Roster
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={p.can_manage_all_shifts}
                    onChange={(e) =>
                      updateUserPrivileges({ ...p, can_manage_all_shifts: e.target.checked })
                    }
                  />
                  All Rosters
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={p.id === myId}
                    checked={p.can_manage_users}
                    onChange={(e) =>
                      updateUserPrivileges({ ...p, can_manage_users: e.target.checked })
                    }
                  />
                  Admin Users
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>
      <section className="bg-white p-4 rounded-xl border space-y-4">
        <div>
          <h2 className="font-semibold">Family Birthdays</h2>
          <p className="text-xs text-slate-500 mt-1">Birthdays repeat yearly. Only the month and day are stored; all signed-in family members can see them on the calendar.</p>
        </div>
        {birthdayMessage && <p role="status" className={`text-sm ${birthdayMessage.startsWith('Could not') || birthdayMessage.startsWith('Birthday list unavailable') ? 'text-red-700' : 'text-blue-700'}`}>{birthdayMessage}</p>}
        <form onSubmit={handleSaveBirthday} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
          <input
            required
            maxLength={60}
            value={birthdayName}
            onChange={e => setBirthdayName(e.target.value)}
            placeholder="Family member name"
            aria-label="Family member name"
            className="border rounded-lg p-2 text-sm"
          />
          <input
            required
            type="date"
            value={birthdayDate}
            onChange={e => setBirthdayDate(e.target.value)}
            aria-label="Birthday date"
            className="border rounded-lg p-2 text-sm"
          />
          <button type="submit" disabled={birthdayBusy} className="bg-blue-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium">
            {birthdayBusy ? 'Saving…' : editingBirthdayId ? 'Update Birthday' : 'Add Birthday'}
          </button>
          {editingBirthdayId && <button type="button" onClick={resetBirthdayForm} className="text-sm underline sm:col-span-3">Cancel edit</button>}
        </form>
        <div className="divide-y">
          {birthdays.map(birthday => (
            <div key={birthday.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <span><span className="mr-1" aria-hidden="true">🎂</span>{birthday.name} <span className="text-slate-500">· {new Date(2000, birthday.birth_month - 1, birthday.birth_day, 12).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}</span></span>
              <span className="flex shrink-0 gap-2">
                <button type="button" onClick={() => { setEditingBirthdayId(birthday.id); setBirthdayName(birthday.name); setBirthdayDate(`2000-${String(birthday.birth_month).padStart(2, '0')}-${String(birthday.birth_day).padStart(2, '0')}`); setBirthdayMessage(''); }} className="text-blue-700">Edit</button>
                <button type="button" onClick={() => handleDeleteBirthday(birthday)} className="text-red-600">Delete</button>
              </span>
            </div>
          ))}
          {birthdays.length === 0 && !birthdayMessage.startsWith('Birthday list unavailable') && <p className="text-sm text-slate-400 py-2">No birthdays added yet.</p>}
        </div>
      </section>
      {editingIdentity && <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-3" onClick={()=>setEditingIdentity(null)}>
        <form onClick={e=>e.stopPropagation()} onSubmit={async e=>{e.preventDefault();const p=profiles.find(x=>x.id===editingIdentity);if(!p)return;await updateUserPrivileges({...p,display_name:identityName,display_name_zh:identityChinese.trim()||null,avatar_icon:identityIcon,color:identityColor});setEditingIdentity(null);}} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[90dvh] overflow-y-auto space-y-3">
          <h2 className="font-bold text-lg">Edit user identity</h2>
          <label className="block text-sm">English display name<input required maxLength={60} className="block w-full border rounded-lg p-2" value={identityName} onChange={e=>setIdentityName(e.target.value)}/></label>
          <label className="block text-sm">Chinese display name<input maxLength={60} className="block w-full border rounded-lg p-2" value={identityChinese} onChange={e=>setIdentityChinese(e.target.value)}/></label>
          <FacePicker value={identityIcon} onChange={setIdentityIcon}/>
          <ColorStudio value={identityColor} onChange={setIdentityColor}/>
          <div className="flex gap-2"><button type="button" onClick={()=>setEditingIdentity(null)} className="flex-1 rounded-lg border p-2">Cancel</button><button type="submit" className="flex-1 rounded-lg bg-blue-600 text-white p-2">Save identity</button></div>
        </form>
      </div>}
    </div>
  );
}
