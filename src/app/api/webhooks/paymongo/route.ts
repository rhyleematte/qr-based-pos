import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const event = JSON.parse(rawBody);

    // Note: In production you MUST verify the webhook signature!
    // e.g., using paymongo's signature verification header `paymongo-signature`

    const eventType = event.data?.attributes?.type;
    
    // We listen for the link/payment success (Legacy/Links)
    if (eventType === 'link.payment.paid') {
      const remarks = event.data.attributes.data.attributes.remarks;
      if (remarks) {
        await supabase
          .from('orders')
          .update({ payment_status: 'paid', status: 'preparing' })
          .eq('id', remarks);
      }
    }

    // New Direct E-Wallet Flow via Sources API
    if (eventType === 'source.chargeable') {
      const sourceId = event.data.attributes.data.id;
      const amount = event.data.attributes.data.attributes.amount;

      // 1. Get order from DB
      const { data: order } = await supabase
        .from('orders')
        .select('id, seller_id')
        .eq('payment_reference_id', sourceId)
        .single();

      if (order) {
        // 2. Get Seller's Secret Key
        const { data: config } = await supabase
          .from('payment_configs')
          .select('secret_key')
          .eq('seller_id', order.seller_id)
          .eq('is_live', true)
          .single();

        if (config) {
          // 3. Capture Payment
          const authHeader = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;
          
          const chargeRes = await fetch('https://api.paymongo.com/v1/payments', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
             body: JSON.stringify({
               data: {
                 attributes: {
                   amount: amount,
                   source: { id: sourceId, type: 'source' },
                   currency: 'PHP',
                   description: `Order ${order.id}`
                 }
               }
             })
          });

          if (chargeRes.ok) {
            // 4. Mark order paid
            await supabase
              .from('orders')
              .update({ payment_status: 'paid', status: 'preparing' })
              .eq('id', order.id);
          } else {
            const errData = await chargeRes.json();
            console.error('Failed to capture Source Payment:', errData);
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('PayMongo Webhook Error:', error);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 400 });
  }
}
