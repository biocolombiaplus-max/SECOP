# BIOadjudica

Plataforma para encontrar, preparar y controlar licitaciones del SECOP II.

| Sección | Qué hace |
| --- | --- |
| Buscar procesos | Consulta en línea los datos abiertos del SECOP II por palabras, UNSPSC, modalidad, departamento, valor y entidad |
| Alertas y oportunidades | Vigila el SECOP, envía correos y ordena lo encontrado por afinidad con la empresa |
| Postulaciones | Tablero por etapas, lista de requisitos, cotizador, verificación de indicadores y expediente en ZIP |
| Documentos | Archivo por empresa con vencimientos y avisos |
| Pliegos con IA | Resumen, requisitos, probabilidad de ganar y plan de mejora, con la llave gratis de Gemini de cada empresa (planes Profesional y Agencia) |
| Generar documentos | 19 plantillas y plantillas propias, con logo, en Word y PDF |
| Mercado | Análisis de compradores y proveedores, contratos por vencer y aviso cuando un competidor firma (planes Profesional y Agencia) |
| Mercado | Quién compra, quién vende y a qué porcentaje del presupuesto se adjudica |
| Mi empresa y Ajustes | Logo, datos, indicadores, experiencia, varias empresas, equipo y correo |

## Publicarla en internet (Vercel)

1. En Vercel, importa este repositorio.
2. En **Storage**, crea una base de datos Postgres (Neon) y conéctala al proyecto. Eso crea `DATABASE_URL`.
3. En **Settings > Environment Variables**, agrega `APP_SECRET`, `CRON_SECRET` y `SETUP_KEY` (tres textos largos y distintos) y `APP_URL` (la dirección del sitio). Todas están explicadas en `.env.example`.
4. Publica, abre el sitio y crea la cuenta de administrador con la `SETUP_KEY`. Las tablas se crean solas.
5. En **Ajustes**, conecta el correo. En Gmail se usa una [contraseña de aplicación](https://myaccount.google.com/apppasswords).

### Frecuencia de las alertas

`vercel.json` programa una revisión diaria a las 6 a. m. Para revisar cada hora, en GitHub crea la variable `APP_URL` y el secreto `CRON_SECRET` (el mismo valor de Vercel) en **Settings > Secrets and variables > Actions**. El flujo `alertas.yml` funciona cuando está en la rama principal.

## En un servidor propio (Docker)

```bash
docker build -t adjudica .
```

```bash
docker run -d -p 3000:3000 -v adjudica:/data -e APP_SECRET=... -e CRON_SECRET=... -e SETUP_KEY=... -e APP_URL=https://tu-dominio adjudica
```

Sin `DATABASE_URL` guarda todo en el volumen `/data`, y revisa las alertas cada hora por su cuenta.

## Desarrollo

```bash
npm install
```

```bash
npm run dev
```

Pruebas: `npm test`. No necesitan internet.

## Límites que conviene conocer

- La fuente es datos.gov.co, que publica con retraso frente al SECOP II (en la prueba del 23 de diciembre de 2026, lo más reciente era del día 20). En procesos de plazo muy corto, como la mínima cuantía, revisa también la plataforma oficial.
- Cubre SECOP II. No incluye SECOP I ni la Tienda Virtual del Estado.
- No presenta ofertas por ti: eso se hace en SECOP II con el usuario de la empresa.
- Las plantillas son una base. Si el pliego trae formato propio, usa ese, y haz revisar los documentos legales antes de firmar.

## Página de ventas y clientes

- La portada (`/`) es la página de ventas; la plataforma empieza en `/inicio`.
- Precios y límites: `src/lib/planes.ts`. Al cambiarlos ahí, cambian en la portada y en la plataforma.
- En **Clientes** (solo administradores) están los pagos, los interesados, las cuentas, los datos de venta, la llave Bre-B y las llaves de ePayco.
- **ePayco**: los datos se escriben en **Clientes** y quedan cifrados con `APP_SECRET`. La confirmación llega a `/api/pagos/epayco`; se valida la firma y además se consulta el estado a ePayco antes de activar. `APP_URL` debe ser la dirección pública del sitio.
- **Llave**: el cliente reporta el pago y un administrador lo confirma en **Clientes** cuando ve el dinero.
- Cada pago suma un mes. No hay cobro automático: se envía un correo con el enlace de pago 5 días antes, 1 día antes y al vencer. El acceso se pausa cuando pasan más de 3 días.
- Una empresa sin plan es propia de la plataforma y no tiene límites.
