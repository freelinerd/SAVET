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

El [Blueprint](../render.yaml) configura únicamente un servicio Node.js y una
base PostgreSQL `savet_qa` sin acceso público a la base. Utiliza el panel y
la API existentes, con una instancia para mantener el tiempo real actual.
La rama `qa` mantiene un único enlace; no crea entornos facturables por PR.
No se conecta a SQL Server, no envía SMS y bloquea el chat externo.

**Activación inicial**

1. En la cuenta de Render, autoriza solo el repositorio `freelinerd/SAVET`.
   En **New > Blueprint**, selecciónalo y usa la rama `qa` y `render.yaml`.
2. Revisa el costo que indica Render para los dos recursos antes de confirmar.
   Configura nombres nuevos: `savet-qa` y `savet-qa-db`. No selecciones recursos
   de producción. Si el nombre del servicio no está disponible, usa uno único.
3. Define en Render `QA_VIEW_PASSWORD` (mínimo 24 caracteres) y
   `QA_ADMIN_PASSWORD` (mínimo 20 caracteres, máximo 72 bytes), aleatorias y
   distintas. El Blueprint genera el secreto JWT y configura la base. No
   publiques ninguna clave en GitHub o en los logs.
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
[DNS personalizado](https://render.com/docs/custom-domains),
[Vercel con Git](https://vercel.com/docs/git).
