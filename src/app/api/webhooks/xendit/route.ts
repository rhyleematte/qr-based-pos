import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: NextRequest) {
  try {
    const event = await req.json();

    // Verify webhook signature in production via `x-callback-token` header matching Xendit Dashboard settings

    const externalId = event.external_id; // e.g. "order_123e4567-e89b-12d3-a456-426614174000"
    const status = event.status; // e.g. "PAID", "SETTLED"

    if (externalId && externalId.startsWith('order_') && (status === 'PAID' || status === 'SETTLED')) {
      const orderId = externalId.replace('order_', '');
      
      await supabase
        .from('orders')
        .update({ payment_status: 'paid', status: 'preparing' })
        .eq('id', orderId);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Xendit Webhook Error:', error);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 400 });
  }
}
