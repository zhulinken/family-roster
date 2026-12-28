'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, usernameToEmail } from '@/lib/supabase';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (session) router.replace('/');
      else setCheckingSession(false);
    }).catch(() => { if (mounted) setCheckingSession(false); });
    return () => { mounted = false; };
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    if (error) {
      setError('Invalid username or password');
      setLoading(false);
    } else {
      setPassword('');
      router.replace('/');
    }
  };

  if (checkingSession) return <div className="min-h-screen flex items-center justify-center text-slate-500">Checking session...</div>;
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-2xl shadow-sm border space-y-4">
        <h1 className="text-xl font-bold text-center">Roster Login</h1>
        <p className="text-xs text-slate-500 text-center">Stay signed in on this device until you sign out or your session expires.</p>
        {error && <p className="text-sm text-red-600 bg-red-50 p-2">{error}</p>}
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="username">Username</label>
          <input id="username" type="text" autoComplete="username" required autoCapitalize="none" value={username}
            onChange={(e) => setUsername(e.target.value)} className="w-full border rounded-lg p-2.5" placeholder="e.g. admin" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} className="w-full border rounded-lg p-2.5" />
        </div>
        <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white font-medium py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
