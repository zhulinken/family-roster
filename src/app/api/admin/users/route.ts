import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { usernameToEmail } from '@/lib/supabase';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Admin client using sb_secret_ key (bypasses RLS for user creation/deletion)
const supabaseAdmin = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function verifyUserManager(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) return null;

  // Verify the logged-in user's JWT using the publishable key client
  const supabaseAuthCheck = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: { user }, error } = await supabaseAuthCheck.auth.getUser();
  if (error || !user) return null;

  // Check admin privilege using the secret key admin client
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('can_manage_users')
    .eq('id', user.id)
    .single();

  return profile?.can_manage_users ? user : null;
}

// CREATE USER
export async function POST(req: NextRequest) {
  if (!(await verifyUserManager(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const {
    username,
    password,
    display_name,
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

  if (authError) return NextResponse.json({ error: authError.message }, { status: 400 });

  const { error: profileError } = await supabaseAdmin.from('profiles').insert({
    id: authData.user.id,
    username: username.trim().toLowerCase(),
    display_name,
    role,
    can_manage_own_shifts,
    can_manage_all_shifts,
    can_manage_users,
    color: color || '#3b82f6',
  });

  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });

  return NextResponse.json({ success: true });
}

// UPDATE USER & PRIVILEGES
export async function PATCH(req: NextRequest) {
  const adminUser = await verifyUserManager(req);
  if (!adminUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const {
    id,
    display_name,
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

// DELETE USER
export async function DELETE(req: NextRequest) {
  const adminUser = await verifyUserManager(req);
  if (!adminUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { id } = await req.json();
  if (id === adminUser.id) {
    return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400 });
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ success: true });
}
