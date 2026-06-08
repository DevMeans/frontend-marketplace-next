# frontend-marketplace-next

Migracion del marketplace a un proyecto nuevo en Next.js (App Router), enfocada en SEO tecnico:

- Rutas amigables con slug: `/marketplace/products/nombre-del-producto-123`
- Canonical por producto y redireccion automatica si entra por slug no canonico
- Metadata por pagina con Open Graph y Twitter Cards
- JSON-LD (`CollectionPage` y `Product`)
- `robots.txt` y `sitemap.xml` generados por Next

## Rutas migradas

- `/marketplace` (catalogo SSR con filtros por querystring)
- `/marketplace/products/[productSlug]` (detalle SSR + seleccion de variantes y agregar al carrito)
- `/marketplace/cart` (carrito funcional con cantidades y metodos de pago)
- `/marketplace/checkout` (checkout funcional conectado a `/public/orders`)
- `/marketplace/order-confirmation/[code]` (confirmacion y resumen de pedido)
- `/marketplace/auth` (login/registro de cliente)
- `/marketplace/account` (perfil y pedidos autenticados)
- `/marketplace/track-order` (consulta para invitados por telefono/email y codigo)

## Variables de entorno

Copiar `.env.example` a `.env.local`:

```bash
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_MARKETPLACE_API_URL=https://backend-modular-production.up.railway.app/api/public
```

## Comandos

```bash
npm install
npm run dev
npm run build
npm run start
```

## Estado de migracion

Esta fase deja operativo el flujo principal end-to-end:
catalogo -> detalle -> carrito -> checkout -> confirmacion, mas autenticacion y cuenta.
