# Demos de clientes y QA

La demo se publica desde GitHub, no desde una computadora de desarrollo.
El alojamiento de la demo no decide dónde vivirá la producción del cliente.

## Estándar por proyecto

1. Usa un repositorio existente o crea uno privado para el proyecto nuevo.
2. Deja un enlace fijo de demo vinculado a una rama `qa`. Revisa cambios con
   PR a esa rama y actualiza la demo cuando pasen las pruebas.
3. Usa Vercel para un frontend compatible que no necesite un servidor
   persistente; usa Render para una API, procesos persistentes o WebSockets.
   Agrega PostgreSQL administrado solo si el proyecto lo necesita.
4. Mantén separados las bases, credenciales y servicios externos. En un SaaS,
   provisiona organizaciones y usuarios ficticios; jamás uses el entorno
   activo de un cliente para una demo.
5. Usa primero el enlace HTTPS del proveedor. Configura DNS de demostración
   cuando haga falta; el dominio final del cliente permanece independiente.

Para otro proyecto reutiliza el flujo, no copies la aplicación ni su base.
Activa previews por PR solo si lo amerita, con datos, accesos y presupuesto
propios. Un despliegue refleja el último commit validado, no cada edición local.

## Piloto SAVET en Render

El [Blueprint](../render.yaml) configura un único servicio Node.js en
**Render Free**. La base de pruebas `savet_qa` se crea por separado en
**Neon Free** y se conecta con TLS. No usamos Render Postgres Free porque
vence después de 30 días. Tampoco se crean entornos por PR. SAVET QA usa
datos ficticios, no se conecta a SQL Server, no envía SMS y bloquea el chat
externo.

Render Free se suspende tras 15 minutos sin tráfico y la primera visita
puede tardar alrededor de un minuto. Estos planes tienen cuotas de uso.
Para evitar cargos, no actives planes o extras de pago. En Render, evitar
agregar un método de pago hace que al agotar las cuotas sin tarjeta se
pausen servicios o compilaciones en vez de facturar excedentes.

**Activación inicial**

1. En [Neon](https://console.neon.tech/), crea un proyecto de pruebas en el
   plan **Free**. En **Branches > Databases**, crea una base llamada
   `savet_qa`. En **Connect**, selecciona esa base y copia la cadena de
   conexión. Incluye una contraseña: pégala solo en Render, no en el chat.
2. Abre [Preparar SAVET QA en Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Ffreelinerd%2FSAVET%2Ftree%2Fqa).
   Conecta solo `freelinerd/SAVET` y confirma la rama `qa`. La revisión
   debe mostrar **un Web Service Free y ninguna base de pago**. No uses
   una vista anterior del Blueprint que muestre dos recursos.
3. Pega la cadena de Neon en `DATABASE_URL`. Define también
   `QA_VIEW_PASSWORD` (mínimo 24 caracteres) y
   `QA_ADMIN_PASSWORD` (mínimo 20 caracteres, máximo 72 bytes), aleatorias y
   distintas. Render genera el secreto JWT. Confirma el despliegue
   solamente si el servicio es Free. No publiques ninguna clave.
4. Comprueba `/api/health` y abre `/admin/` en el enlace HTTPS de Render.
   El navegador pide el usuario de demo `savet-qa` y su clave de acceso.
   Después entra como `HVPQAADMIN` con su clave inicial y cámbiala al entrar.
   Crea cuentas HVP individuales para los demás testers.
5. Verifica que sin clave de demo se rechacen el panel, la API y la conexión
   de Socket.IO. Ya dentro, confirma que se vean los miembros y solicitudes
   de prueba y que el flujo en tiempo real funcione.

La aplicación siembra sus datos ficticios al arrancar, sin reponer la
contraseña inicial después de cambiarla. No ejecutes `npm run seed` en QA
alojado: es el cargador de datos local. La compuerta web no se diseñó para la
app Flutter; una distribución móvil de QA requiere habilitar su acceso
por separado.

**Actualizaciones:** la acción `SAVET QA` ejecuta pruebas en Linux y arranca el
backend con PostgreSQL desechable. En Render, `checksPass` actualiza el enlace
al aprobarse las pruebas del nuevo commit de `qa`. Mantén `main` y
`savet.veteranosrd.com` fuera del despliegue de demo.

Referencias: [Render Blueprints](https://render.com/docs/blueprint-spec),
[Render Free](https://render.com/docs/free),
[Neon Free](https://neon.com/pricing),
[Vercel con Git](https://vercel.com/docs/git).
