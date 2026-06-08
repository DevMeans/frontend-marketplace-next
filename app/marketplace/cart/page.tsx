import type { Metadata } from 'next';
import { MarketplaceCartPageClient } from '@/components/marketplace-cart-page';

export const metadata: Metadata = {
  title: 'Carrito | Marketplace mayorista',
  description: 'Revisa variantes, cantidades y total de tu pedido mayorista antes de checkout.',
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: '/marketplace/cart',
  },
};

export default function CartPage() {
  return <MarketplaceCartPageClient />;
}
