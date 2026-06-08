'use client';

import Link from 'next/link';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';

export function ProductCartChip() {
  const cart = useMarketplaceCart();
  const units = cart.hydrated ? cart.totalUnits : 0;

  return (
    <Link className="cart-chip" href="/marketplace/cart">
      Pedido ({units})
    </Link>
  );
}
