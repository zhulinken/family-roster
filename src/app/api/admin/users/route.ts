import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { usernameToEmail } from '@/lib/supabase';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function verifyUserManager(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) return null;

  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  if (!user) return null;

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('can_manage_users')
    .eq('id', user.id)
    .single();

  return profile?.can_manage_users ? user : null;
}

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
