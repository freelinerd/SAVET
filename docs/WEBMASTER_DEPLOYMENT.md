# SAVET - Guia rapida para despliegue en servidor Windows

Dominio publico propuesto para app movil:

- `https://savet.veteranosrd.com`

Servicio local esperado:

- `http://localhost:3000`
- Alternativa interna: `http://192.168.10.3:3000`

## 1. Requisitos

- Windows 10 Pro con acceso a la red interna.
- Node.js LTS instalado.
- Acceso del servidor a SQL Server de la Hermandad.
- Public Hostname de Cloudflare Tunnel:
  - Hostname: `savet.veteranosrd.com`
  - Service: `http://localhost:3000`

## 2. Variables de entorno

Dentro de `backend`, copiar:

```powershell
copy .env.production.example .env
notepad .env
```

Completar en `.env`:

- `DB_HOST`
- `DB_APP_NAME`
- `DB_READ_NAME`
- `DB_DISCOUNTS_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `JWT_SECRET`
- `ADMIN_PASSWORD`

Notas:

- `DB_USER` puede escribir en `dbSavetHermandad`, pero debe ser solo lectura sobre `SFA_Pensionado` y `SFA_PensionadoDescto`.
- El sistema escribe y lee sus tablas propias `App_*` en `dbSavetHermandad`.
- El sistema consulta las bases oficiales `SFA_Pensionado` y `SFA_PensionadoDescto` solo con `SELECT`.
- Si usan usuarios SQL separados, pueden configurar `DB_APP_USER` / `DB_APP_PASSWORD` para SAVET, `DB_READ_USER` / `DB_READ_PASSWORD` para miembros y `DB_DISCOUNTS_USER` / `DB_DISCOUNTS_PASSWORD` para descuentos.
- `PUBLIC_API_HOSTS=savet.veteranosrd.com` mantiene el panel admin fuera del acceso publico del tunel.

## 3. Instalacion

Desde PowerShell:

```powershell
cd C:\SAVET\backend
npm ci --omit=dev
npm run sync
npm run seed
```

`npm run sync` tambien crea o verifica las tablas clinicas propias de SAVET:

- `App_MedicalRecords`
- `App_MedicalEncounters`

Estas tablas viven en `dbSavetHermandad`. No modifican la base oficial de miembros.

## 4. Probar manualmente

```powershell
npm start
```

Abrir:

- Salud API: `http://localhost:3000/api/health`
- Panel interno: `http://192.168.10.3:3000/admin/`
- API publica por tunel: `https://savet.veteranosrd.com/api/health`

Nota: la ruta correcta es `/api/health`.

## 5. Mantener encendido con PM2

```powershell
npm install -g pm2
cd C:\SAVET\backend
pm2 start server.js --name savet-api
pm2 save
```

Para ver estado:

```powershell
pm2 status
pm2 logs savet-api
```

En Windows, si desean que PM2 levante despues de reiniciar el servidor, pueden usar `pm2-windows-startup`, NSSM o una tarea programada que ejecute `pm2 resurrect`.

## 6. Panel admin interno

El panel se sirve desde:

- `http://192.168.10.3:3000/admin/`

Si tienen DNS interno, crear un registro como:

- `panel.savet` -> `192.168.10.3`

Entonces el personal podria usar:

- `http://panel.savet:3000/admin/`

## 7. Datos de miembros

Esta version consulta directamente SQL Server:

- `[Cooperativa].[Socio]`
- `[Pensionado].[SocioPensionado]`
- `[Pensionado].[Rango]`
- `[Pensionado].[Institucion]`
- `[dbo].[SocioDescuento]` en `SFA_PensionadoDescto`
- `[dbo].[SocioDescuentoDetalle]` en `SFA_PensionadoDescto`
- `[dbo].[ConceptoDescuento]` en `SFA_PensionadoDescto`

La escritura de SAVET queda separada en:

- `dbSavetHermandad`

La lectura oficial de miembros queda en:

- `SFA_Pensionado`

La lectura oficial de descuentos de nomina queda en:

- `SFA_PensionadoDescto`

Si prefieren que SAVET use una API existente en lugar de SQL Server directo, enviar:

- URL base de la API.
- Metodo de autenticacion.
- Endpoint para buscar por cedula.
- Ejemplo de respuesta JSON.

Con eso se adapta el servicio de consulta sin cambiar la app movil ni el panel.

## 8. Diagnostico de acceso HVP-ADMIN

Si el panel rechaza el usuario inicial, comprobar la cuenta sin mostrar la clave:

```powershell
cd C:\SAVET\backend
npm run admin:check
```

El login acepta tanto `HVP-ADMIN` como `HVPADMIN`. Si la cuenta no existe, esta
inactiva o la clave guardada no coincide con `ADMIN_PASSWORD`, restaurar
unicamente el acceso administrativo:

```powershell
npm run admin:reset
```

El restablecimiento usa el valor actual de `ADMIN_PASSWORD` en `.env`, reactiva
`HVP-ADMIN` y obliga a cambiar la clave despues del siguiente inicio de sesion.
