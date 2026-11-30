import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasPermission, PROFILE_SELECT } from '@/lib/roles';
import { sendOrderStatus } from '@/lib/email/emailService';
import { needsSecondFactor } from '@/lib/supabase/mfa';

// Returns one order to whoever is allowed to see it: the customer who placed it,
// an admin, or anyone holding the private receipt token (guest checkout).
export async function GET(request, { params }) {
  const { id } = await params;
  const token = new URL(request.url).searchParams.get('token');
  const notFound = NextResponse.json({ error: 'Order not found.' }, { status: 404 });

  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: 'Orders are temporarily unavailable.' }, { status: 503 });
  }

  const { data: order } = await admin.from('orders').select('*').eq('id', id).maybeSingle();
  if (!order) return notFound;

  let allowed = Boolean(token && order.receipt_token && token === order.receipt_token);
  if (!allowed) {
    const supabase = await createClient();
    const { data: { user: signedIn } } = await supabase.auth.getUser();
    const user = signedIn && !(await needsSecondFactor(supabase)) ? signedIn : null;
    if (user && order.user_id === user.id) {
      allowed = true;
    } else if (user) {
      const { data: profile } = await supabase.from('profiles').select(PROFILE_SELECT).eq('id', user.id).single();
      allowed = hasPermission(profile, 'orders.view');
    }
  }
  if (!allowed) return notFound;

  const { receipt_token, ...publicOrder } = order;
  return NextResponse.json({ order: publicOrder });
}

// Staff change an order's status. The update runs as the signed-in staff member, so the
// database's own rules decide (orders.update permission, status-only edits, no reopening
// cancelled orders); then the customer gets an email for the statuses that need one.
const STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!STATUSES.includes(body?.status)) return NextResponse.json({ error: 'Unknown status.' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });

  const { data: updated, error } = await supabase.from('orders').update({ status: body.status }).eq('id', id).select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!updated?.length) return NextResponse.json({ error: 'You do not have permission to update this order.' }, { status: 403 });

  const { data: order } = await createAdminClient().from('orders').select('*').eq('id', id).single();
  const email = await sendOrderStatus({ order, status: body.status, origin: new URL(request.url).origin });
  return NextResponse.json({ status: body.status, emailed: Boolean(email?.sent) });
}
