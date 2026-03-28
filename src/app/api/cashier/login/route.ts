import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: NextRequest) {
  try {
    const { cashierId, password } = await req.json();

    if (!cashierId || !password) {
      return NextResponse.json({ error: 'Missing Cashier ID or Password' }, { status: 400 });
    }

    // 1. Fetch Cashier by identifier
    const { data: cashier, error } = await supabase
      .from('cashiers')
      .select('*')
      .eq('cashier_id', cashierId)
      .eq('password', password) // Simplified check, ideally use hashing in production
      .maybeSingle();

    if (error || !cashier) {
      return NextResponse.json({ error: 'Invalid Cashier ID or Password' }, { status: 401 });
    }

    // 2. Fetch Seller Profile for store title
    const { data: seller } = await supabase
      .from('profiles')
      .select('restaurant_name, primary_color')
      .eq('id', cashier.seller_id)
      .maybeSingle();

    return NextResponse.json({
      success: true,
      cashier: {
        id: cashier.id,
        seller_id: cashier.seller_id,
        first_name: cashier.first_name,
        last_name: cashier.last_name,
        restaurant_name: seller?.restaurant_name || 'My Kitchen',
        primary_color: seller?.primary_color || '#ec4899',
      }
    });

  } catch (error: any) {
    console.error('Cashier Login Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
