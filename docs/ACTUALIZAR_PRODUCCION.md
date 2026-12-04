# Publicar SAVET en producción

## QA y producción se aprueban por separado

La demo de la rama `qa` se actualiza cuando pasan sus pruebas. **Producción
no se actualiza con un push a QA ni con un push a main.** No se cambia
`savet.veteranosrd.com`, el túnel, el puerto ni las bases de la Hermandad.

1. Prueba los cambios en QA. Revisa en un PR lo que se va a incorporar a
   `main`, incluidos los cambios de esquema y las reglas de acceso.
2. Desde Actions ejecuta **SAVET production package** sobre `main` con una
   versión nueva, por ejemplo `2.1.0`. Vuelve a probar ese commit exacto en
   CI y adjunta al borrador `prod-v2.1.0` solo el ZIP con el panel, el
   backend y los recursos necesarios. No incluye `.env`, bases, datos
   iniciales ni la app Flutter.
3. Un responsable revisa el borrador y lo **publica como release estable
   más reciente** en una ventana acordada. Esa publicación es la aprobación
   de instalación. Deja pendiente el borrador hasta ese momento.

## Preparación única por el webmaster

1. Habilita [releases inmutables](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes)
   en el repositorio antes de publicar la primera versión. Limita quién
   puede crear y publicar una versión de producción.
2. Usa el mismo usuario de Windows y el mismo `PM2_HOME` que ejecutan
   `savet-backend`. Comprueba que haya una sola instancia en modo fork que
   ejecute `server.js` directamente, con `cwd` en su carpeta del backend.
   Si hoy PM2 inicia `npm` o hay otro proceso escuchando en 3000, el
   webmaster debe normalizarlo en una ventana de mantenimiento.
3. Instala el [actualizador](../deploy/production/Update-Savet.ps1) en una
   carpeta administrada por el cliente, por ejemplo `C:\SAVET-DEPLOY`. No lo
   ejecutes desde una carpeta de release. Deja el `.env` de producción en su
   ruta fija; comprueba que contiene la configuración completa del backend.
   El actualizador no edita ni copia ese archivo.
4. Antes de habilitar la tarea automática, ensaya la instalación y la
   reversión con un proceso PM2 y bases SQL Server no productivos. En el servidor real,
   verifica primero el modo `Check`, que no instala paquetes ni cambia PM2.
   Si el repositorio es privado, usa una credencial con lectura de
   contenidos en `SAVET_RELEASE_TOKEN`, disponible para la tarea de Windows;
   no la pongas en el comando ni en GitHub.
5. Programa una tarea de Windows con **no iniciar otra instancia**.
   Ejecuta en los horarios acordados, bajo la cuenta de servicio de PM2,
   con acceso HTTPS saliente a GitHub y al registro npm. No se abre un
   puerto de administración, no hace falta Git y no se instala un runner
   de GitHub Actions en el servidor. Ajusta las rutas, nombre y puerto a
   los valores comprobados del sitio:

```powershell
powershell.exe -NoProfile -File C:\SAVET-DEPLOY\Update-Savet.ps1 -Mode Check
powershell.exe -NoProfile -File C:\SAVET-DEPLOY\Update-Savet.ps1 -Mode Install
```

Conserva los registros de la tarea y usa una cuenta con permisos solo sobre
la carpeta de despliegue, la configuración compartida y su proceso PM2.

## Instalación y reversión

El actualizador acepta únicamente un release publicado, estable, inmutable
y más reciente que la versión activa, con hash SHA-256 de GitHub. Instala
dependencias y comprueba que el esquema de producción es compatible **antes
de detener PM2**. Las versiones gestionadas validan el esquema, no crean
tablas o columnas al arrancar. Si el esquema no está listo, el webmaster
respalda `dbSavetHermandad` y aplica la migración revisada por separado;
las bases oficiales siguen siendo de solo lectura.

Una vez arrancada la versión, se verifica el PID que escucha, el puerto, la
respuesta de `/api/health` y la versión. Si falla, vuelve a iniciar la
versión anterior y bloquea el nuevo tag para evitar reinicios repetidos.
Para volver manualmente a la última versión:

```powershell
powershell.exe -NoProfile -File C:\SAVET-DEPLOY\Update-Savet.ps1 -Mode Rollback
```

La reversión restaura el código, no la base de datos. Mantén separadas la
validación de migraciones y la aprobación de la versión.
Después de resolver un fallo, el webmaster puede reintentar el mismo tag
con `-Mode Install -RetryBlocked` fuera de la tarea automática.
