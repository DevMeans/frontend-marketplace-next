'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMarketplaceAuth } from '@/lib/marketplace-auth-context';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';

export function TopNav() {
  const router = useRouter();
  const auth = useMarketplaceAuth();
  const cart = useMarketplaceCart();

  const canRenderState = auth.hydrated && cart.hydrated;
  const units = canRenderState ? cart.totalUnits : 0;
  const fullName = canRenderState && auth.user
    ? `${auth.user.firstName || ''} ${auth.user.lastName || ''}`.trim()
    : '';

  const onLogout = () => {
    auth.logout();
    router.push('/marketplace');
    router.refresh();
  };

  return (
    <header className="mk-topbar">
      <div className="mk-mobile-bar">
        <Link href="/marketplace" className="brand">
          Marketplace B2B
        </Link>
        <div className="mk-mobile-icons" aria-label="Accesos rapidos">
          <Link href="/marketplace" aria-label="Buscar productos"><span className="mk-icon mk-icon-search" aria-hidden="true" /></Link>
          <Link href="/marketplace/auth" aria-label="Mi cuenta"><span className="mk-icon mk-icon-user" aria-hidden="true" /></Link>
          <Link href="/marketplace/cart" aria-label={`Pedido con ${units} unidades`}><span className="mk-icon mk-icon-bag" aria-hidden="true" /></Link>
          <Link href="/marketplace" aria-label="Menu"><span className="mk-icon mk-icon-menu" aria-hidden="true" /></Link>
        </div>
      </div>

      <div className="mk-topbar-actions">
        <nav className="mk-nav">
          <Link href="/marketplace">Catalogo</Link>
          <Link href="/marketplace/cart">Pedido ({units})</Link>
          <Link href="/marketplace/checkout">Pagar</Link>
          <Link href="/marketplace/track-order">Mis pedidos</Link>
        </nav>

        {canRenderState && auth.isAuthenticated ? (
          <div className="mk-account-pill">
            <Link href="/marketplace/account" className="mk-account-name">
              {fullName || auth.user?.email || 'Mi cuenta'}
            </Link>
            <button type="button" className="mk-logout-btn" onClick={onLogout}>
              Salir
            </button>
          </div>
        ) : (
          <Link href="/marketplace/auth" className="mk-auth-link">
            Ingresar
          </Link>
        )}
      </div>
    </header>
  );
}
