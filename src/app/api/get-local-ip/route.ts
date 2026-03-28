import { NextResponse } from 'next/server';
import os from 'os';

export async function GET() {
  const interfaces = os.networkInterfaces();
  let localIp = '';

  for (const devName in interfaces) {
    const iface = interfaces[devName];
    if (!iface) continue;

    for (const alias of iface) {
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
        // Prioritize 192.168.x.x or 10.x.x.x/172.16.x.x (typical local IPs)
        if (alias.address.startsWith('192.168.') || alias.address.startsWith('10.') || alias.address.startsWith('172.')) {
          localIp = alias.address;
          break;
        }
        // Fallback to any other non-internal IPv4
        if (!localIp) localIp = alias.address;
      }
    }
    if (localIp && (localIp.startsWith('192.168.') || localIp.startsWith('10.') || localIp.startsWith('172.'))) break;
  }

  return NextResponse.json({ ip: localIp || '127.0.0.1' });
}
