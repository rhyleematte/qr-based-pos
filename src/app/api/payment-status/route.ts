import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const paymentIntentId = searchParams.get('paymentIntentId');
    const sellerId = searchParams.get('sellerId');

    if (!paymentIntentId || !sellerId) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    // Fetch payment config to get API keys
    const { data: config, error: configErr } = await supabase
      .from('payment_configs')
      .select('secret_key, provider')
      .eq('seller_id', sellerId)
      .eq('is_live', true)
      .single();

    if (configErr || !config) {
      return NextResponse.json({ error: 'No active payment config found' }, { status: 500 });
    }

    const authHeader = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;

    // Poll PayMongo Payment Intent status (server-side, no client_key needed)
    const res = await fetch(
      `https://api.paymongo.com/v1/payment_intents/${paymentIntentId}`,
      { headers: { 'Authorization': authHeader } }
    );

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.errors?.[0]?.detail || 'Failed to fetch payment status');
    }

    const status = data.data?.attributes?.status;

    // If payment succeeded, mark the order as paid and send to kitchen queue
    if (status === 'succeeded') {
      await supabase
        .from('orders')
        .update({ payment_status: 'paid', status: 'pending' })
        .eq('payment_reference_id', paymentIntentId);
    }

    // If payment failed or QR expired, mark the order as failed in Supabase
    if (status === 'payment_error' || status === 'expired') {
      await supabase
        .from('orders')
        .update({ payment_status: 'failed', status: 'cancelled' })
        .eq('payment_reference_id', paymentIntentId);
    }

    return NextResponse.json({ status });

  } catch (error: any) {
    console.error('Payment Status Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
