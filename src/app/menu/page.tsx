'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Storefront from '@/components/shared/Storefront';

function MenuContent() {
  const searchParams = useSearchParams();
  const sellerId = searchParams.get('seller');
  return <Storefront sellerParamId={sellerId} />;
}

export default function MenuPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <MenuContent />
    </Suspense>
  );
}
