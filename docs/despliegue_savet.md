# Estrategia de despliegue SAVET

## Objetivo

Mantener el panel web administrativo dentro de la red de la Hermandad y exponer
solo la API necesaria para la aplicacion movil.

## Arquitectura recomendada

- Servidor de la Hermandad: `192.168.10.3`
- Backend Node.js: `localhost:3000`
- Panel web interno: `http://192.168.10.3:3000/admin/`
- API publica para la app movil: `https://savet.veteranosrd.com/api`
- Base de datos: SQL Server `SFA_Pensionado`
- Acceso publico: Cloudflare Tunnel hacia `http://localhost:3000`

Usaremos `savet.veteranosrd.com` para la app movil. Aunque el nombre sea mas
general, el backend bloquea el panel administrativo cuando la peticion entra por
ese host publico. El panel no debe publicarse.

## Proteccion aplicada en el backend

El servidor ya soporta `PUBLIC_API_HOSTS`. Cuando una peticion entra por uno de
esos hosts, solo se permiten rutas `/api/` no administrativas.

Configurar en `.env`:

```env
PORT=3000
PUBLIC_API_HOSTS=savet.veteranosrd.com
DEV_MODE=false
NODE_ENV=production
SMS_PROVIDER=disabled
```

El alta movil se completa con ayuda del personal de la Hermandad. El operador
valida al veterano desde el panel, crea su acceso y entrega el PIN temporal en
persona o por telefono. En el primer inicio de sesion, la app obliga al miembro
a crear su PIN personal.

Si en el futuro se habilita el autoservicio por SMS, cambiar a
`SMS_PROVIDER=twilio` y agregar las credenciales `TWILIO_*`.

Quedan bloqueados desde el host publico:

- `/admin`
- `/assets`
- `/api/admin`
- `/socket.io`

Los operadores siguen entrando al panel por red interna, por ejemplo:

```text
http://192.168.10.3:3000/admin/
```

## Cloudflare Tunnel

En Cloudflare Zero Trust crear un tunnel, por ejemplo:

```text
savet-api-hermandad
```

Public hostname:

```text
savet.veteranosrd.com -> http://localhost:3000
```

En Windows 10 Pro, Cloudflare mostrara un comando parecido a:

```powershell
cloudflared.exe service install <TUNNEL_TOKEN>
```

El token lo genera Cloudflare al crear el connector. No debe guardarse en GitHub.

## DNS

`veteranosrd.com` ya responde con IPs de Cloudflare, asi que el dominio parece
estar usando Cloudflare. Al crear el public hostname del tunnel, Cloudflare puede
crear el CNAME hacia `<TUNNEL_ID>.cfargotunnel.com`.

## App movil

La app usa por defecto:

```text
https://savet.veteranosrd.com/api
```

En modo desarrollo, la app usa por defecto la IP local de pruebas:

```text
http://192.168.100.41:3000/api
```

Para probar contra otro servidor local se puede ejecutar:

```powershell
flutter run --dart-define=SAVET_API_BASE_URL=http://192.168.10.3:3000/api
```

## Orden de despliegue

1. Actualizar el codigo en el servidor.
2. Ejecutar `npm install` en `backend`.
3. Configurar `.env` con `PUBLIC_API_HOSTS` y SMS.
4. Ejecutar la sincronizacion de tablas `App_*`.
5. Levantar backend en `localhost:3000`.
6. Crear el Cloudflare Tunnel hacia `localhost:3000`.
7. Probar desde fuera de la red:
   - `https://savet.veteranosrd.com/api/auth/login`
   - `https://savet.veteranosrd.com/admin` debe devolver bloqueo o no disponible.
8. Probar desde red interna:
   - `http://192.168.10.3:3000/admin/`

## Fuentes oficiales

- Cloudflare Tunnel setup: https://developers.cloudflare.com/tunnel/setup/
- Cloudflare Tunnel routing: https://developers.cloudflare.com/tunnel/routing/
- Cloudflare ingress rules: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/
