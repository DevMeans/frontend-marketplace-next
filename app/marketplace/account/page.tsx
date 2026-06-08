import type { Metadata } from 'next';
import { MarketplaceAccountPageClient } from '@/components/marketplace-account-page';

export const metadata: Metadata = {
  title: 'Mi cuenta mayorista',
  description: 'Gestiona tu perfil y consulta tus pedidos mayoristas.',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: '/marketplace/account',
  },
};

export default function MarketplaceAccountPage() {
  return <MarketplaceAccountPageClient />;
}
