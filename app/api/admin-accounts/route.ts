import { NextResponse } from 'next/server';
import { requireDevCaller, serviceClient, OWNER_EMAIL } from '@/src/utils/serverAdminAuth';

// Admin-account provisioning — DEVELOPERS ONLY.
//
// The page at /admin_accounts is shown to devauth users in the sidebar and
// bottom tab bar. Every handler re-checks that caller server-side with
// requireDevCaller (built-in DEV_EMAILS + the devauth table). The service-role
// key stays here; the browser can only reach these operations through this
// route after proving it holds a developer login.
//
// Admin roles live in spring_userauth (an email list). The matching Supabase
// Auth user owns the password. Create provisions both; edit can change the
// login email / password / display name; delete removes the role and, unless
// the same login is also used by the staff or secretary portal, the auth user.

const DEV_EMAILS = ['blackboxinfo01@gmail.com', 'rhemaexpertsolutions@gmail.com'];
const norm = (e: unknown) => String(e || '').toLowerCase().trim();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AdminUser = {
  id: string;
  email?: string | null;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  user_metadata?: Record<string, any> | null;
};

// The login directory can be larger than one page. Walk it so duplicate checks
// never miss an account sitting beyond the first 1,000 auth users.
async function listAllAuthUsers(admin: ReturnType<typeof serviceClient>): Promise<AdminUser[]> {
  const users: AdminUser[] = [];
  for (let page = 1; page <= 25; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const batch = (data?.users || []) as unknown as AdminUser[];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  return users;
}

const findAuthUser = (users: AdminUser[], email: string) =>
  users.find((u) => norm(u.email) === norm(email)) || null;

const displayName = (user: AdminUser | null, staffName?: string) => {
  const meta = user?.user_metadata || {};
  return (
    String(meta.full_name || meta.name || meta.display_name || '').trim() ||
    String(staffName || '').trim()
  );
};

async function isProtectedEmail(admin: ReturnType<typeof serviceClient>, email: string) {
  const key = norm(email);
  if (!key) return true;
  if (key === norm(OWNER_EMAIL)) return true;
  if (DEV_EMAILS.map(norm).includes(key)) return true;
  try {
    const { data } = await admin.from('devauth').select('email').ilike('email', key);
    return !!(data && data.length);
  } catch {
    // A missing devauth table must not block normal admin management.
    return false;
  }
}

// GET /api/admin-accounts — every admin role + its login status.
export async function GET(request: Request) {
  try {
    const caller = await requireDevCaller(request);
    if (!caller) {
      return NextResponse.json({ error: 'Developer access required' }, { status: 403 });
    }

    const admin = serviceClient();
    const [rolesRes, users, staffRes] = await Promise.all([
      admin.from('spring_userauth').select('*'),
      listAllAuthUsers(admin),
      Promise.resolve(admin.from('spring_staff').select('email, name')).catch(() => ({ data: [], error: null } as any)),
    ]);

    if (rolesRes.error) {
      return NextResponse.json({ error: 'Could not load admins: ' + rolesRes.error.message }, { status: 500 });
    }

    const nameByEmail: Record<string, string> = {};
    for (const row of staffRes.data || []) {
      if (row?.email && row?.name) nameByEmail[norm(row.email)] = row.name;
    }

    // Repair admin logins provisioned before the API started copying the email
    // into user_metadata. Several dashboard screens still test that field, so
    // backfill it here rather than leaving those accounts half-authorised.
    await Promise.all(
      (rolesRes.data || []).map(async (row: any) => {
        const email = norm(row.email);
        const user = findAuthUser(users, email);
        if (!user) return;
        if (String(user.user_metadata?.email || '').trim().toLowerCase() === email) return;
        try {
          const { data } = await admin.auth.admin.updateUserById(user.id, {
            user_metadata: { ...(user.user_metadata || {}), email },
          });
          if (data?.user) user.user_metadata = (data.user as any).user_metadata;
        } catch {
          // Listing must keep working even if a repair call fails.
        }
      })
    );

    const admins = (rolesRes.data || [])
      .map((row: any) => norm(row.email))
      .filter((email: string) => email && !DEV_EMAILS.map(norm).includes(email) && email !== norm(OWNER_EMAIL))
      .filter((email: string, index: number, list: string[]) => list.indexOf(email) === index)
      .sort()
      .map((email: string) => {
        const user = findAuthUser(users, email);
        return {
          email,
          name: displayName(user, nameByEmail[email]),
          hasLogin: !!user,
          authUserId: user?.id || null,
          createdAt: user?.created_at || null,
          lastSignInAt: user?.last_sign_in_at || null,
        };
      });

    return NextResponse.json({ admins });
  } catch (error: any) {
    console.error('admin-accounts GET error:', error);
    const msg = String(error?.message || '').includes('SERVICE_ROLE')
      ? 'Server is missing SUPABASE_SERVICE_ROLE_KEY'
      : error.message || 'Request failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/admin-accounts — create an admin login + role.
// Body: { email, password, name? }
export async function POST(request: Request) {
  try {
    const caller = await requireDevCaller(request);
    if (!caller) {
      return NextResponse.json({ error: 'Developer access required' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({} as any));
    const email = norm(body?.email);
    const password = String(body?.password || '');
    const name = String(body?.name || '').trim();

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const admin = serviceClient();
    if (await isProtectedEmail(admin, email)) {
      return NextResponse.json({ error: 'That email belongs to a developer account and cannot be added as an admin' }, { status: 403 });
    }

    const { data: existingRole } = await admin
      .from('spring_userauth')
      .select('email')
      .ilike('email', email)
      .maybeSingle();
    if (existingRole) {
      return NextResponse.json({ error: 'An admin with this email already exists' }, { status: 409 });
    }

    const authUsers = await listAllAuthUsers(admin);
    if (findAuthUser(authUsers, email)) {
      return NextResponse.json(
        { error: 'A login with this email already exists. Use a different email for this admin.' },
        { status: 409 }
      );
    }

    // Supabase Auth can intermittently fail with a transient database error.
    // Retry server-side failures, but stop immediately on client errors such
    // as "email already registered".
    let createdUser: AdminUser | null = null;
    let createError: any = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: name, role: 'admin', email },
        });
        createdUser = (res.data?.user || null) as unknown as AdminUser | null;
        createError = res.error;
      } catch (thrown) {
        createError = thrown;
        createdUser = null;
      }
      if (!createError && createdUser) break;
      const status = Number(createError?.status) || 0;
      if (status >= 400 && status < 500) break;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }

    if (createError || !createdUser) {
      const message = String(createError?.message || 'Could not create the login');
      const status = /already|exists|registered/i.test(message) ? 409 : 500;
      return NextResponse.json({ error: message }, { status });
    }

    const { error: roleError } = await admin.from('spring_userauth').insert({ email });
    if (roleError) {
      // Never leave a login that cannot reach the dashboard.
      try { await admin.auth.admin.deleteUser(createdUser.id); } catch { /* best effort */ }
      return NextResponse.json(
        { error: 'Login created but the admin role could not be saved: ' + roleError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      admin: {
        email,
        name: displayName(createdUser, name),
        hasLogin: true,
        authUserId: createdUser.id,
        createdAt: createdUser.created_at || null,
        lastSignInAt: null,
      },
    });
  } catch (error: any) {
    console.error('admin-accounts POST error:', error);
    const msg = String(error?.message || '').includes('SERVICE_ROLE')
      ? 'Server is missing SUPABASE_SERVICE_ROLE_KEY'
      : error.message || 'Request failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// PATCH /api/admin-accounts — edit an admin's login.
// Body: { email, newEmail?, password?, name? }
// `email` identifies the current admin; the other fields are optional.
export async function PATCH(request: Request) {
  try {
    const caller = await requireDevCaller(request);
    if (!caller) {
      return NextResponse.json({ error: 'Developer access required' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({} as any));
    const email = norm(body?.email);
    const newEmail = body?.newEmail !== undefined ? norm(body.newEmail) : email;
    const password = body?.password !== undefined ? String(body.password || '') : '';
    const name = body?.name !== undefined ? String(body.name || '').trim() : undefined;

    if (!email) {
      return NextResponse.json({ error: 'Missing admin email' }, { status: 400 });
    }
    if (!EMAIL_RE.test(newEmail)) {
      return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    }
    if (password && password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const admin = serviceClient();
    if (await isProtectedEmail(admin, email) || await isProtectedEmail(admin, newEmail)) {
      return NextResponse.json({ error: 'Developer accounts cannot be edited here' }, { status: 403 });
    }

    const { data: roleRow, error: roleReadError } = await admin
      .from('spring_userauth')
      .select('email')
      .ilike('email', email)
      .maybeSingle();
    if (roleReadError) {
      return NextResponse.json({ error: 'Could not load the admin: ' + roleReadError.message }, { status: 500 });
    }
    if (!roleRow) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
    }

    if (newEmail !== email) {
      const { data: duplicateRole } = await admin
        .from('spring_userauth')
        .select('email')
        .ilike('email', newEmail)
        .maybeSingle();
      if (duplicateRole) {
        return NextResponse.json({ error: 'Another admin already uses that email' }, { status: 409 });
      }
    }

    const authUsers = await listAllAuthUsers(admin);
    const currentUser = findAuthUser(authUsers, email);
    const newEmailUser = newEmail !== email ? findAuthUser(authUsers, newEmail) : currentUser;

    if (newEmailUser && currentUser && newEmailUser.id !== currentUser.id) {
      return NextResponse.json({ error: 'A login already uses that email' }, { status: 409 });
    }

    let authUserId = currentUser?.id || null;
    let warning = '';

    if (currentUser) {
      const updates: Record<string, any> = {};
      if (newEmail !== email) {
        updates.email = newEmail;
        updates.email_confirm = true;
      }
      if (password) updates.password = password;
      // Always refresh the metadata copy of the address and role — this also
      // repairs admin logins provisioned before the email copy existed.
      updates.user_metadata = {
        ...(currentUser.user_metadata || {}),
        ...(name !== undefined ? { full_name: name } : {}),
        role: 'admin',
        email: newEmail,
      };
      if (Object.keys(updates).length) {
        const { error: authErr } = await admin.auth.admin.updateUserById(currentUser.id, updates);
        if (authErr) {
          return NextResponse.json({ error: 'Login update failed: ' + authErr.message }, { status: 500 });
        }
      }
    } else if (password) {
      // An orphaned role row (no login) can be repaired right here.
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: newEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: name || '', role: 'admin', email: newEmail },
      });
      if (createErr || !created?.user) {
        return NextResponse.json({ error: 'Could not create the login: ' + (createErr?.message || 'unknown error') }, { status: 500 });
      }
      authUserId = created.user.id;
    } else {
      warning = 'This admin had no login; the email/role row was updated but no password was set.';
    }

    if (newEmail !== email) {
      const { error: roleUpdateError } = await admin
        .from('spring_userauth')
        .update({ email: newEmail })
        .ilike('email', email);
      if (roleUpdateError) {
        // Roll the login email back so role and auth never drift apart.
        if (currentUser) {
          try { await admin.auth.admin.updateUserById(currentUser.id, { email, email_confirm: true }); } catch { /* best effort */ }
        }
        return NextResponse.json({ error: 'Could not update the admin role: ' + roleUpdateError.message }, { status: 500 });
      }
    }

    let freshUser: AdminUser | null = null;
    if (authUserId) {
      try {
        const refreshed = await admin.auth.admin.getUserById(authUserId);
        freshUser = (refreshed?.data?.user || null) as unknown as AdminUser | null;
      } catch { /* keep the values we already have */ }
    }

    return NextResponse.json({
      admin: {
        email: newEmail,
        name: displayName(freshUser, name),
        hasLogin: !!authUserId,
        authUserId,
        createdAt: freshUser?.created_at || currentUser?.created_at || null,
        lastSignInAt: freshUser?.last_sign_in_at || null,
      },
      ...(warning ? { warning } : {}),
    });
  } catch (error: any) {
    console.error('admin-accounts PATCH error:', error);
    const msg = String(error?.message || '').includes('SERVICE_ROLE')
      ? 'Server is missing SUPABASE_SERVICE_ROLE_KEY'
      : error.message || 'Request failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// DELETE /api/admin-accounts — remove an admin role.
// Body: { email }
export async function DELETE(request: Request) {
  try {
    const caller = await requireDevCaller(request);
    if (!caller) {
      return NextResponse.json({ error: 'Developer access required' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({} as any));
    const email = norm(body?.email);
    if (!email) {
      return NextResponse.json({ error: 'Missing admin email' }, { status: 400 });
    }

    const admin = serviceClient();
    if (await isProtectedEmail(admin, email)) {
      return NextResponse.json({ error: 'Developer accounts cannot be deleted here' }, { status: 403 });
    }

    const { data: roleRow } = await admin
      .from('spring_userauth')
      .select('email')
      .ilike('email', email)
      .maybeSingle();
    if (!roleRow) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
    }

    const { error: deleteRoleError } = await admin
      .from('spring_userauth')
      .delete()
      .ilike('email', email);
    if (deleteRoleError) {
      return NextResponse.json({ error: 'Could not remove the admin role: ' + deleteRoleError.message }, { status: 500 });
    }

    // Is this login also the person's staff / teacher / secretary account? If
    // so, deleting the Supabase user would lock them out of another portal, so
    // we only remove the dashboard role.
    const checks = await Promise.allSettled([
      admin.from('spring_teacherauth').select('email').ilike('email', email),
      admin.from('spring_secretaryauth').select('email').ilike('email', email),
      admin.from('spring_staff').select('id').ilike('email', email),
    ]);
    const shared = checks.some(
      (res) => res.status === 'fulfilled' && !res.value.error && (res.value.data || []).length > 0
    );

    let loginDeleted = false;
    if (!shared) {
      const users = await listAllAuthUsers(admin);
      const user = findAuthUser(users, email);
      if (user) {
        try { await admin.auth.admin.signOut(user.id); } catch { /* ignore */ }
        try {
          const { error } = await admin.auth.admin.deleteUser(user.id);
          loginDeleted = !error;
        } catch { /* best effort */ }
      }
    }

    return NextResponse.json({ deleted: true, email, loginDeleted, loginKept: shared });
  } catch (error: any) {
    console.error('admin-accounts DELETE error:', error);
    const msg = String(error?.message || '').includes('SERVICE_ROLE')
      ? 'Server is missing SUPABASE_SERVICE_ROLE_KEY'
      : error.message || 'Request failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
