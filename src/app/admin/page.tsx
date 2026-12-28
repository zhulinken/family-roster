'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type RolePreset = 'read_only' | 'roster_user' | 'admin';

type Profile = {
  id: string;
  username: string;
  display_name: string;
  role: RolePreset;
  can_manage_own_shifts: boolean;
  can_manage_all_shifts: boolean;
  can_manage_users: boolean;
  color: string;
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
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RolePreset>('roster_user');
  const [canOwn, setCanOwn] = useState(true);
  const [canAll, setCanAll] = useState(false);
  const [canUsers, setCanUsers] = useState(false);
  const [color, setColor] = useState('#ec4899');
  const [msg, setMsg] = useState('');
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

    const { data } = await supabase.from('profiles').select('*').order('created_at');
    if (data) setProfiles(data);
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
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-9 w-11 border rounded-lg cursor-pointer"
            />
          </div>
        </div>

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
                  <input
                    type="color"
                    value={p.color}
                    onChange={(e) => updateUserPrivileges({ ...p, color: e.target.value })}
                    className="w-5 h-5 rounded cursor-pointer border-0"
                  />
                  <div>
                    <p className="font-medium text-sm">{p.display_name}</p>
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
    </div>
  );
}
