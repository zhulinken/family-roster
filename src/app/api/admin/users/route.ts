import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { usernameToEmail } from '@/lib/supabase';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function verifyUserManager(req: NextRequest): Promise<{ user: any; reason?: string }> {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) return { user: null, reason: 'Missing Authorization token from browser' };

  if (!secretKey) return { user: null, reason: 'SUPABASE_SERVICE_ROLE_KEY is missing in Vercel' };

  const supabaseAuthCheck = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: { user }, error: authErr } = await supabaseAuthCheck.auth.getUser();
  if (authErr || !user) {
    return { user: null, reason: `Auth check failed: ${authErr?.message || 'No user'}` };
  }

  // Query profile using the user's own authenticated client (respects RLS SELECT policy)
  const { data: profile, error: profErr } = await supabaseAuthCheck
    .from('profiles')
    .select('can_manage_users')
    .eq('id', user.id)
    .single();

  if (profErr || !profile) {
    return { user: null, reason: `Profile check failed: ${profErr?.message || 'No profile row'}` };
  }

  if (!profile.can_manage_users) {
    return { user: null, reason: 'can_manage_users is false for this user' };
  }

  return { user };
}

export async function POST(req: NextRequest) {
  const { user, reason } = await verifyUserManager(req);
  if (!user) {
    return NextResponse.json({ error: `Unauthorized (${reason})` }, { status: 403 });
  }

  const {
    username,
    password,
    display_name,
    display_name_zh,
    avatar_icon,
    role,
    can_manage_own_shifts,
    can_manage_all_shifts,
    can_manage_users,
    color,
  } = await req.json();

  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true,
  });

  if (authError) {
    return NextResponse.json({ error: `CreateAuth failed: ${authError.message}` }, { status: 400 });
  }

  const { error: profileError } = await supabaseAdmin.from('profiles').insert({
    id: authData.user.id,
    username: username.trim().toLowerCase(),
    display_name,
    display_name_zh,
    avatar_icon,
    role,
    can_manage_own_shifts,
    can_manage_all_shifts,
    can_manage_users,
    color: color || '#3b82f6',
  });

  if (profileError) {
    return NextResponse.json({ error: `InsertProfile failed: ${profileError.message}` }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

export async function PATCH(req: NextRequest) {
  const { user, reason } = await verifyUserManager(req);
  if (!user) {
    return NextResponse.json({ error: `Unauthorized (${reason})` }, { status: 403 });
  }

  const {
    id,
    display_name,
    display_name_zh,
    avatar_icon,
    role,
    can_manage_own_shifts,
    can_manage_all_shifts,
    can_manage_users,
    color,
    password,
  } = await req.json();

  if (password && password.trim().length >= 6) {
    const { error: pwError } = await supabaseAdmin.auth.admin.updateUserById(id, { password });
    if (pwError) return NextResponse.json({ error: pwError.message }, { status: 400 });
  }

  if (display_name !== undefined) {
    const { error } = await supabaseAdmin
      .from('profiles')
      .update({
        display_name,
        ...(display_name_zh !== undefined ? { display_name_zh: typeof display_name_zh === 'string' ? display_name_zh.trim() || null : null } : {}),
        ...(avatar_icon !== undefined ? { avatar_icon } : {}),
        role,
        can_manage_own_shifts,
        can_manage_all_shifts,
        can_manage_users,
        color,
      })
      .eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const { user, reason } = await verifyUserManager(req);
  if (!user) {
    return NextResponse.json({ error: `Unauthorized (${reason})` }, { status: 403 });
  }

  const { id } = await req.json();
  if (id === user.id) {
    return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400 });
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ success: true });
}
