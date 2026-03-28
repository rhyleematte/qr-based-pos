'use client';

import { useParams } from 'next/navigation';
import Storefront from '@/components/shared/Storefront';

export default function CustomerMenuPage() {
  const { qrCodeId } = useParams() as { qrCodeId: string };
  return <Storefront qrCodeId={qrCodeId} />;
}
