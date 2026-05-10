import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Almacena el JWT de forma cifrada en el dispositivo.
/// iOS: Keychain. Android: EncryptedSharedPreferences.
/// Al hacer logout, se borra TODO — no queda rastro de la sesión.
class TokenStorage {
  TokenStorage._();
  static final TokenStorage instance = TokenStorage._();

  final _storage = const FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
  );

  static const _keyToken  = 'herm_jwt';
  static const _keyUserId = 'herm_user_id';
  static const _keyRole   = 'herm_user_role';
  static const _keyCedula = 'herm_user_cedula';

  // ── Guardar ────────────────────────────────────────────────────
  Future<void> saveToken(String token)   => _storage.write(key: _keyToken,  value: token);
  Future<void> saveUserId(String id)     => _storage.write(key: _keyUserId, value: id);
  Future<void> saveRole(String role)     => _storage.write(key: _keyRole,   value: role);
  Future<void> saveCedula(String cedula) => _storage.write(key: _keyCedula, value: cedula);

  Future<void> saveAll({
    required String token,
    required String userId,
    required String role,
    required String cedula,
  }) async {
    await Future.wait([
      saveToken(token),
      saveUserId(userId),
      saveRole(role),
      saveCedula(cedula),
    ]);
  }

  // ── Leer ───────────────────────────────────────────────────────
  Future<String?> getToken()  => _storage.read(key: _keyToken);
  Future<String?> getUserId() => _storage.read(key: _keyUserId);
  Future<String?> getRole()   => _storage.read(key: _keyRole);
  Future<String?> getCedula() => _storage.read(key: _keyCedula);

  Future<bool> get hasToken async => (await getToken()) != null;

  // ── Logout — borra TODO del dispositivo ───────────────────────
  /// Después de esto no queda ningún dato de sesión en el teléfono.
  /// El usuario debe hacer login de nuevo para obtener un nuevo token.
  Future<void> clear() => _storage.deleteAll();
}