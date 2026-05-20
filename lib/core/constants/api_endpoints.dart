/// URL base de la API.
///
/// ┌─────────────────────────────────────────────────────────────────┐
/// │  CAMBIA SOLO LA LÍNEA DE baseUrl SEGÚN DONDE PRUEBES            │
/// ├─────────────────────────────────────────────────────────────────┤
/// │  Emulador Android        → 'http://10.0.2.2:3000/api'           │
/// │  Simulador iOS           → 'http://127.0.0.1:3000/api'          │
/// │  Dispositivo físico WiFi → 'http://TU_IP_LOCAL:3000/api'        │
/// │    (corre ipconfig en Windows y busca "Dirección IPv4")         │
/// │  Producción desplegada   → 'https://tu-backend.railway.app/api' │
/// └─────────────────────────────────────────────────────────────────┘

class ApiEndpoints {
  ApiEndpoints._();

  // ── CAMBIA ESTA LÍNEA ────────────────────────────────────────────
  static const String baseUrl = 'http://192.168.100.41:3000/api';
  // ────────────────────────────────────────────────────────────────

  // Auth
  static const String login      = '/auth/login';
  static const String me         = '/auth/me';

  // Usuarios
  static const String profile    = '/users/profile';
  static const String serviceStatus = '/service-status/me';

  // Categorías
  static const String categories = '/categories';

  // Solicitudes
  static const String requests   = '/requests';
  static String requestById(String id)   => '/requests/$id';
  static String requestStatus(String id) => '/requests/$id/status';

  // Chat IA
  static const String chat       = '/chat';
}
