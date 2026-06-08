import type { Metadata } from 'next';
import { MarketplaceCheckoutPageClient } from '@/components/marketplace-checkout-page';

export const metadata: Metadata = {
  title: 'Checkout | Marketplace mayorista',
  description: 'Completa datos de entrega y confirma tu pedido mayorista.',
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: '/marketplace/checkout',
  },
};

export default function CheckoutPage() {
  return <MarketplaceCheckoutPageClient />;
}
