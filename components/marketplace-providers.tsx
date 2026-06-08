'use client';

import { MarketplaceAuthProvider } from '@/lib/marketplace-auth-context';
import { MarketplaceCartProvider } from '@/lib/marketplace-cart-context';

export function MarketplaceProviders({ children }: { children: React.ReactNode }) {
  return (
    <MarketplaceAuthProvider>
      <MarketplaceCartProvider>{children}</MarketplaceCartProvider>
    </MarketplaceAuthProvider>
  );
}
