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

    const provider = (config.provider || 'paymongo').toLowerCase();

    // 3. Process based on Provider
    if (provider === 'paymongo') {
      if (order.total_amount < 100) {
        return NextResponse.json({ error: 'PayMongo requires a minimum transaction amount of ₱100.00' }, { status: 400 });
      }

      const auth = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;
      const amountInCents = Math.round(order.total_amount * 100);

      // Helper: scan every known field path PayMongo might use for QR PH
      function extractQr(na: any): { type: 'url' | 'data'; value: string } | null {
        if (!na) return null;
        // Prefer raw EMV string — renders as crisp vector via QRCodeSVG (better scan rate)
        const raw =
          na?.code?.data ||
          na?.qr_code?.data || na?.qr_code?.value ||
          na?.qr_code?.content || na?.qr_code?.qr_string;
        if (raw && typeof raw === 'string') return { type: 'data', value: raw };
        if (typeof na?.qr_code === 'string' && na.qr_code.length > 0) return { type: 'data', value: na.qr_code };
        // Fall back to image URL if no raw data available
        const imageUrl =
          na?.code?.image_url || na?.code?.test_url ||
          na?.qr_code?.image_url || na?.qr_code?.url ||
          na?.qr_code_url || na?.image_url || na?.url;
        if (imageUrl && typeof imageUrl === 'string') return { type: 'url', value: imageUrl };
        return null;
      }

      const host = req.headers.get('host') || 'localhost:3000';
      const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
      const returnUrl = `${protocol}://${host}/menu`;

      // ── Step 1: Create Payment Intent ──────────────────────────────────────
      const intentRes = await fetch('https://api.paymongo.com/v1/payment_intents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': auth },
        body: JSON.stringify({
          data: {
            attributes: {
              amount: amountInCents,
              currency: 'PHP',
              payment_method_allowed: ['qrph'],
              capture_type: 'automatic',
              description: `Order #${order.order_number} at ${config.name}`
            }
          }
        })
      });
      const intentData = await intentRes.json();
      if (!intentRes.ok) throw new Error(intentData.errors?.[0]?.detail || 'Failed to create payment intent');
      const paymentIntentId: string = intentData.data.id;
      const clientKey: string = intentData.data.attributes.client_key;
      console.log('[PayMongo] intent created:', paymentIntentId);

      // ── Step 2: Create QR PH Payment Method (server-side, secret key) ──────
      const pmRes = await fetch('https://api.paymongo.com/v1/payment_methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': auth },
        body: JSON.stringify({ data: { attributes: { type: 'qrph' } } })
      });
      const pmData = await pmRes.json();
      if (!pmRes.ok) throw new Error(pmData.errors?.[0]?.detail || 'Failed to create payment method');
      const paymentMethodId: string = pmData.data.id;
      console.log('[PayMongo] payment method created:', paymentMethodId);

      // ── Step 3: Attach → triggers QR code generation ───────────────────────
      const attachRes = await fetch(`https://api.paymongo.com/v1/payment_intents/${paymentIntentId}/attach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': auth },
        body: JSON.stringify({
          data: {
            attributes: {
              payment_method: paymentMethodId,
              return_url: returnUrl,
              client_key: clientKey
            }
          }
        })
      });
      const attachData = await attachRes.json();
      if (!attachRes.ok) throw new Error(attachData.errors?.[0]?.detail || 'Failed to attach payment method');
      console.log('[PayMongo] attach status:', attachData.data?.attributes?.status);
      console.log('[PayMongo] attach next_action:', JSON.stringify(attachData.data?.attributes?.next_action));

      // ── Step 4: Extract QR — retry GET if not in attach response ───────────
      let qrCodeUrl: string | null = null;
      let qrRawData: string | null = null;

      let qrResult = extractQr(attachData.data?.attributes?.next_action);
      if (qrResult?.type === 'url') qrCodeUrl = qrResult.value;
      if (qrResult?.type === 'data') qrRawData = qrResult.value;

      // PayMongo sometimes generates the QR async — retry GET up to 4 times
      for (let attempt = 0; attempt < 4 && !qrCodeUrl && !qrRawData; attempt++) {
        await new Promise(r => setTimeout(r, 600));
        const getRes = await fetch(`https://api.paymongo.com/v1/payment_intents/${paymentIntentId}`, {
          headers: { 'Content-Type': 'application/json', 'Authorization': auth }
        });
        const getData = await getRes.json();
        const na = getData.data?.attributes?.next_action;
        console.log(`[PayMongo] GET attempt ${attempt + 1} status:`, getData.data?.attributes?.status);
        console.log(`[PayMongo] GET attempt ${attempt + 1} next_action:`, JSON.stringify(na));
        qrResult = extractQr(na);
        if (qrResult?.type === 'url') qrCodeUrl = qrResult.value;
        if (qrResult?.type === 'data') qrRawData = qrResult.value;
      }

      if (!qrCodeUrl && !qrRawData) {
        return NextResponse.json({
          error: 'PayMongo did not return a QR code. Check your server logs for the raw next_action.',
        }, { status: 500 });
      }

      // Update order with payment details
      await supabase.from('orders').update({
        payment_provider: 'paymongo',
        payment_reference_id: paymentIntentId,
        payment_url: qrCodeUrl || qrRawData
      }).eq('id', order.id);

      return NextResponse.json({ qrCodeUrl, qrRawData, paymentIntentId, clientKey, orderId: order.id });

    } else if (provider === 'xendit') {
      const authHeader = `Basic ${Buffer.from(config.secret_key + ':').toString('base64')}`;
      const host = req.headers.get('host') || 'localhost:3000';
      const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
      const successUrl = `${protocol}://${host}/menu`;

      const response = await fetch('https://api.xendit.co/v2/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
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

      await supabase.from('orders').update({
        payment_provider: 'xendit',
        payment_reference_id: xlData.id,
        payment_url: xlData.invoice_url
      }).eq('id', order.id);

      return NextResponse.json({ checkoutUrl: xlData.invoice_url });
    } else {
      return NextResponse.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
    }

  } catch (error: any) {
    console.error('Checkout API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
