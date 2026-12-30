# Alimentos Saludables · Plataforma de pedidos

Web de pedidos para celular y compu. El cliente elige sus menús, revisa el pedido y lo envía por WhatsApp con un mensaje ya armado. La persona administradora carga los platos, las fotos, los precios, las etiquetas y los destacados del día desde un panel simple.

Todo funciona con servicios **gratuitos**:

| Pieza | Servicio | Para qué | Plan gratis |
|---|---|---|---|
| Código | GitHub | Guardar el proyecto | Gratis |
| Web | Vercel (o Netlify) | Publicar la web con su link | Gratis (uso personal) |
| Datos, login y fotos | Supabase | Menús, configuración, pedidos y fotos | 500 MB de datos, 1 GB de fotos, 5 GB de tráfico por mes |

> **Importante sobre Supabase gratis:** si el proyecto pasa 7 días seguidos sin ninguna visita, se pausa. Se reactiva desde supabase.com con un clic. Con clientes entrando a diario no pasa.

---

## 1. Probarla en la compu (modo demo)

Sin cuenta de Supabase, la web funciona en **modo de prueba** con el menú real del 06/11 cargado. Los cambios del panel se guardan solo en ese navegador.

```bash
cd pedidos
npm install
npm run dev
```

- Tienda: http://localhost:5173
- Panel: http://localhost:5173/admin (en modo demo se entra sin contraseña)

## 2. Crear la base de datos en Supabase (una sola vez)

1. Entrá a [supabase.com](https://supabase.com), creá una cuenta y un **New project** (región: São Paulo, la más cercana). Guardá la contraseña de la base en un lugar seguro.
2. Andá a **SQL Editor → New query**, pegá todo el contenido de [`supabase/schema.sql`](supabase/schema.sql) y tocá **Run**. Si actualizás desde una versión anterior, volvé a correrlo: agrega las columnas nuevas (por ejemplo el costo extra de las guarniciones) sin borrar nada.
3. Creá el usuario administrador: **Authentication → Users → Add user → Create new user**. Poné el correo y una contraseña, y tildá **Auto Confirm User**.
4. Volvé al **SQL Editor** y corré esta línea con ese mismo correo:
   ```sql
   insert into public.admins (email) values ('correo-del-admin@gmail.com');
   ```
   Solo los correos de la tabla `admins` pueden editar. Para sumar otra persona más adelante, repetí los pasos 3 y 4.
5. Recomendado: en **Authentication → Sign In / Providers → Email**, apagá **Allow new users to sign up** para que nadie pueda crearse una cuenta desde afuera.
6. Copiá los datos de conexión desde **Project Settings → API**:
   - `Project URL`
   - `anon public` key (es pública, se puede poner en la web sin problema)

### 2.b Activar Finanzas (una sola vez)

1. En **SQL Editor**, pegá y corré [`supabase/03-finanzas.sql`](supabase/03-finanzas.sql). Crea las tablas de finanzas, las cajas (Efectivo, Banco, Mercado Pago) y las categorías de gastos.
2. Los administradores que ya existen quedan como **dueño** (ven todo). Para la persona que **solo carga y ve el día**:
   ```sql
   insert into public.admins (email, role) values ('correo@ejemplo.com', 'staff')
   on conflict (email) do update set role = 'staff';
   ```
   (Primero creala en Authentication → Users, como al dueño.)


## 3. Publicar la web en Vercel

1. Subí la carpeta `pedidos` a un repositorio de GitHub (puede ser privado).
2. En [vercel.com](https://vercel.com) → **Add New → Project** → elegí el repositorio.
   - Framework: **Vite** (lo detecta solo)
   - Root directory: `pedidos` si subiste la carpeta completa de Alimentos Saludables
3. En **Environment Variables** agregá:
   - `VITE_SUPABASE_URL` = el Project URL
   - `VITE_SUPABASE_ANON_KEY` = la anon public key
4. **Deploy**. Te da un link tipo `alimentos-saludables.vercel.app`, que se puede cambiar en Settings → Domains.
5. Entrá a `tu-link/admin`, iniciá sesión y en **Configuración → Cargar menú de ejemplo** para arrancar con los platos del menú real, o cargalos de cero.

Cada vez que se sube un cambio a GitHub, Vercel publica la nueva versión sola.

> **Netlify** también sirve: mismo procedimiento, build `npm run build`, carpeta `dist`. El archivo `public/_redirects` ya está listo.

Para trabajar en la compu contra la base real, copiá `.env.example` como `.env.local` y completá los dos datos.

---

## Cómo está armado (para quien la modifique)

```
pedidos/
├─ supabase/schema.sql        Tablas, seguridad y bucket de fotos
├─ public/marca/              Logo y elementos del kit gráfico
├─ src/
│  ├─ lib/                    Tipos, precios, horarios, mensaje de WhatsApp, compresión de fotos
│  ├─ data/
│  │  ├─ source.ts            Contrato de datos (todas las pantallas usan solo esto)
│  │  ├─ supabase.ts          Implementación real
│  │  ├─ demo.ts              Implementación de prueba (navegador)
│  │  └─ seed.ts              Menú de ejemplo + configuración por defecto
│  ├─ modules/
│  │  ├─ shop/                Tienda: catálogo, ficha del plato, pedido
│  │  ├─ cart/                Carrito
│  │  └─ admin/               Panel: inicio, menús, destacados, pedidos, etiquetas, guarniciones, categorías, configuración
│  ├─ components/             Íconos y piezas compartidas
│  └─ styles/base.css         Colores y fuentes de la marca (editar :root)
```

### Sumar un módulo nuevo (Clientes, Stock, Análisis…)

1. Agregá las tablas en `supabase/schema.sql` (con sus políticas `public.is_admin()`).
2. Sumá las funciones al contrato `DataSource` en `src/data/source.ts` y implementalas en `supabase.ts` y `demo.ts`.
3. Creá la pantalla en `src/modules/admin/` (o en su propia carpeta).
4. Registrala en `src/modules/admin/registry.ts` y sumá la ruta en `AdminApp.tsx`. El menú lateral y las tarjetas del Inicio se arman solos.

El módulo **Menú para redes** (`src/modules/social/`) es un ejemplo de módulo agregado así: sus plantillas están en `posters.ts` y `posters.css` (generadas desde `maquetas-redes/index.html`, con clases `px-` para no chocar con el resto) y la imagen se genera en el navegador con `html-to-image`, sin servicios externos. Las fuentes se sirven desde la propia web (`@fontsource`) para que salgan bien en la imagen.

Para probar el panel sin tocar la base real: `npm run dev -- --mode demo` (usa `.env.demo`, que deja la conexión vacía).

La tabla `orders` ya guarda cada pedido enviado (cliente, platos, total, horario y forma de pago), así que **Clientes** y **Análisis** pueden construirse sobre datos que ya se están juntando.

### Detalles técnicos

- React 19 + TypeScript + Vite. Sin librerías de interfaz: CSS propio con los tokens del manual de marca.
- El panel se carga aparte (lazy) para que la tienda sea liviana en el celular.
- Las fotos se comprimen en el navegador antes de subir: 1200 px WebP (foto grande) y 480 px (miniatura).
- El catálogo queda guardado en el celular del cliente y se actualiza al abrir, así la tienda aparece al instante.
- Horarios calculados en la zona horaria `America/Argentina/Tucuman`.
- Comandos: `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`.
