/// URL base de la API.
///
/// Produccion:
///   https://savet.veteranosrd.com/api
///
/// Desarrollo:
///   flutter run --dart-define=SAVET_API_BASE_URL=http://TU_IP_LOCAL:3000/api
class ApiEndpoints {
  ApiEndpoints._();

  static const String baseUrl = String.fromEnvironment(
    'SAVET_API_BASE_URL',
    defaultValue: 'https://savet.veteranosrd.com/api',
  );

  // Auth
  static const String login = '/auth/login';
  static const String me = '/auth/me';

  // Usuarios
  static const String profile = '/users/profile';
  static const String serviceStatus = '/service-status/me';

  // Categorias
  static const String categories = '/categories';

  // Solicitudes
  static const String requests = '/requests';
  static String requestById(String id) => '/requests/$id';
  static String requestStatus(String id) => '/requests/$id/status';

  // Chat IA
  static const String chat = '/chat';
}
