import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Pagina no encontrada | Marketplace mayorista',
  description: 'La ruta solicitada no existe o el contenido ya no esta disponible.',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: '/marketplace',
  },
};

export default function NotFoundPage() {
  return (
    <section className="placeholder-page">
      <h1>Pagina no encontrada</h1>
      <p>La ruta solicitada no existe o el producto no esta disponible.</p>
      <p>
        <Link href="/marketplace" className="back-link">
          Volver al catalogo
        </Link>
      </p>
    </section>
  );
}
