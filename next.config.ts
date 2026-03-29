import type { NextConfig } from "next";
import os from 'os';

const getLocalIPs = () => {
  const interfaces = os.networkInterfaces();
  const addresses: Set<string> = new Set([
    'localhost', '127.0.0.1', '0.0.0.0', '::', '::1',
    'localhost:3000', '127.0.0.1:3000', '0.0.0.0:3000'
  ]);

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      const addr = iface.address;
      addresses.add(addr);
      addresses.add(`${addr}:3000`);
      
      // Standardize for HMR (Next.js 15+ needs protocols too)
      const protocolPrefixes = ['http://', 'https://', 'ws://', 'wss://'];
      protocolPrefixes.forEach(p => {
        addresses.add(`${p}${addr}`);
        addresses.add(`${p}${addr}:3000`);
      });
    }
  }
  
  // Also add some common ones just in case
  addresses.add('http://localhost:3000');
  addresses.add('ws://localhost:3000');
  addresses.add('http://127.0.0.1:3000');
  addresses.add('ws://127.0.0.1:3000');

  return Array.from(addresses);
};

const nextConfig: NextConfig = {
  allowedDevOrigins: getLocalIPs(), // Dynamically allow all local network IPs for HMR
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'wvgvlcpysswxlcfuhqiw.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;
