import type { Metadata } from 'next';
import { MarketplaceAuthPageClient } from '@/components/marketplace-auth-page';

export const metadata: Metadata = {
  title: 'Acceso de clientes | Marketplace mayorista',
  description: 'Inicia sesion o crea tu cuenta de cliente para gestionar compras mayoristas.',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: '/marketplace/auth',
  },
};

export default function MarketplaceAuthPage() {
  return <MarketplaceAuthPageClient />;
}
