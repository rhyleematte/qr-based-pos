import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ error: 'This endpoint has been removed. Local IP access is no longer supported.' }, { status: 410 });
}
