'use client';

import Link from 'next/link';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';

interface MarketplaceCartShortcutProps {
  className?: string;
  label?: string;
}

export function MarketplaceCartShortcut({ className = '', label = 'Pedido' }: MarketplaceCartShortcutProps) {
  const cart = useMarketplaceCart();
  const units = cart.hydrated ? cart.totalUnits : 0;

  return (
    <Link className={className} href="/marketplace/cart">
      {label} ({units})
    </Link>
  );
}
