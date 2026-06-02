/// URL base de la API.
///
/// Produccion:
///   https://savet.veteranosrd.com/api
///
/// Desarrollo:
///   flutter run --dart-define=SAVET_API_BASE_URL=http://TU_IP_LOCAL:3000/api
class ApiEndpoints {
  ApiEndpoints._();

  static const String productionBaseUrl = 'https://savet.veteranosrd.com/api';
  static const String localDevBaseUrl = 'http://192.168.100.41:3000/api';
  static const bool _isReleaseBuild = bool.fromEnvironment('dart.vm.product');

  static const String baseUrl = String.fromEnvironment(
    'SAVET_API_BASE_URL',
    defaultValue: _isReleaseBuild ? productionBaseUrl : localDevBaseUrl,
  );

  // Auth
  static const String login = '/auth/login';
  static const String me = '/auth/me';
  static const String changePin = '/auth/cambiar-pin';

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
