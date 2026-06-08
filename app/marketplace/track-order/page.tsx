import type { Metadata } from 'next';
import { MarketplaceTrackOrderPageClient } from '@/components/marketplace-track-order-page';

export const metadata: Metadata = {
  title: 'Seguimiento | Marketplace mayorista',
  description: 'Consulta estado, unidades reservadas y pendientes de tu pedido mayorista.',
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: '/marketplace/track-order',
  },
};

export default function TrackOrderPage() {
  return <MarketplaceTrackOrderPageClient />;
}
