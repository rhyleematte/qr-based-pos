import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: NextRequest) {
  try {
    const { orderId, sellerId, paymentType } = await req.json();

    if (!orderId || !sellerId || !paymentType) {
      return NextResponse.json({ error: 'Missing orderId, sellerId, or paymentType' }, { status: 400 });
    }

    // 1. Fetch Order Details
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('id, total_amount, order_number')
      .eq('id', orderId)
      .single();

    if (orderErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // 2. Fetch Active Payment Config
    const { data: config, error: configErr } = await supabase
      .from('payment_configs')
      .select('*')
      .eq('seller_id', sellerId)
      .eq('is_live', true)
      .single();

    if (configErr || !config) {
      return NextResponse.json({ error: 'No active payment gateway found for this store' }, { status: 500 });
    }

    let checkoutUrl = '';
    let referenceId = '';

    const host = req.headers.get('host') || 'localhost:3000';
    const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
    // Instead of redirecting blindly back to menu, redirect to a generic success page or just back to the menu
    const successUrl = `${protocol}://${host}/menu`;

    const provider = (config.provider || 'paymongo').toLowerCase();

    // 3. Process based on Provider
    if (provider === 'paymongo') {
      if (order.total_amount < 100) {
        return NextResponse.json({ error: 'PayMongo requires a minimum transaction amount of ₱100.00' }, { status: 400 });
      }

      const authHeader = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;
      const amountInCents = Math.round(order.total_amount * 100);
      
      // Map frontend payment type to PayMongo method types
      let methodType = 'gcash';
      if (paymentType === 'paymaya') methodType = 'paymaya';
      else if (paymentType === 'grab_pay') methodType = 'grab_pay';
      else if (paymentType === 'visa') methodType = 'card';
      else if (paymentType === 'instapay') methodType = 'qrph';
      else if (paymentType === 'bank_transfer') methodType = 'dob';

      const response = await fetch('https://api.paymongo.com/v1/checkout_sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          data: {
            attributes: {
              send_email_receipt: true,
              show_description: true,
              show_line_items: true,
              description: `Order #${order.order_number} at ${config.name}`,
              line_items: [
                {
                  amount: amountInCents,
                  currency: 'PHP',
                  name: `Order #${order.order_number}`,
                  quantity: 1
                }
              ],
              payment_method_types: [methodType],
              success_url: successUrl,
              cancel_url: successUrl
            }
          }
        })
      });

      const pmData = await response.json();
      if (!response.ok) {
        throw new Error(pmData.errors?.[0]?.detail || 'PayMongo API Error');
      }

      checkoutUrl = pmData.data.attributes.checkout_url;
      referenceId = pmData.data.id;

    } else if (provider === 'xendit') {
      const authHeader = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;
      
      const response = await fetch('https://api.xendit.co/v2/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          external_id: `order_${order.id}`,
          amount: Number(order.total_amount),
          description: `Order #${order.order_number}`,
          success_redirect_url: successUrl
        })
      });

      const xlData = await response.json();
      if (!response.ok) {
        throw new Error(xlData.message || 'Xendit API Error');
      }

      checkoutUrl = xlData.invoice_url;
      referenceId = xlData.id;
    } else {
      return NextResponse.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
    }

    // 4. Update Order with payment details
    await supabase.from('orders').update({
      payment_provider: provider,
      payment_reference_id: referenceId,
      payment_url: checkoutUrl
    }).eq('id', order.id);

    return NextResponse.json({ checkoutUrl });

  } catch (error: any) {
    console.error('Checkout API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
