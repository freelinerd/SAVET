import '../../core/services/api_client.dart';
import '../../core/services/token_storage.dart';
import '../../core/constants/api_endpoints.dart';
import '../models/user_model.dart';

class AuthDataSource {
  final _api = ApiClient.instance;
  final _storage = TokenStorage.instance;

  /// Login — guarda token, userId, role y cédula de forma segura.
  Future<UserModel> login(String cedula, String pin) async {
    final data = await _api.post(
      ApiEndpoints.login,
      {'cedula': cedula, 'pin': pin},
      auth: false,
    );

    final token = data['token'] as String;
    final user = UserModel.fromJson(data['user'] as Map<String, dynamic>);

    // Guardar todos los datos de sesión cifrados en el dispositivo
    await _storage.saveAll(
      token: token,
      userId: user.id,
      role: user.rol,
      cedula: user.cedula,
    );

    return user;
  }

  /// Obtiene el perfil del usuario autenticado desde el backend.
  Future<UserModel> getMe() async {
    final data = await _api.get(ApiEndpoints.me);
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  /// Cambia el PIN temporal antes de permitir el uso normal de la app.
  Future<UserModel> changePin(String pinActual, String nuevoPin) async {
    final data = await _api.post(ApiEndpoints.changePin, {
      'pinActual': pinActual,
      'nuevoPin': nuevoPin,
      'confirmarPin': nuevoPin,
    });
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  /// Logout completo — borra TODOS los datos de sesión del dispositivo.
  /// Después de esto, hasToken = false y el usuario va al login.
  Future<void> logout() => _storage.clear();
}
