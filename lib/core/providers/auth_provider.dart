import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/datasources/auth_datasource.dart';
import '../../data/models/user_model.dart';
import '../../core/services/api_client.dart';
import '../../core/services/token_storage.dart';

enum AuthStatus { unknown, authenticated, pinChangeRequired, unauthenticated }

class AuthState {
  final AuthStatus status;
  final UserModel? user;
  final bool isLoading;
  final String? error;

  const AuthState({
    this.status = AuthStatus.unknown,
    this.user,
    this.isLoading = false,
    this.error,
  });

  AuthState copyWith({
    AuthStatus? status,
    UserModel? user,
    bool? isLoading,
    String? error,
    bool clearError = false,
  }) =>
      AuthState(
        status: status ?? this.status,
        user: user ?? this.user,
        isLoading: isLoading ?? this.isLoading,
        error: clearError ? null : (error ?? this.error),
      );
}

class AuthNotifier extends StateNotifier<AuthState> {
  final _ds = AuthDataSource();
  final _storage = TokenStorage.instance;

  AuthNotifier() : super(const AuthState()) {
    _checkExistingSession();
  }

  AuthStatus _statusFor(UserModel user) => user.debeCambiarPin
      ? AuthStatus.pinChangeRequired
      : AuthStatus.authenticated;

  /// Al arrancar la app, verifica si hay sesión activa guardada.
  Future<void> _checkExistingSession() async {
    final hasToken = await _storage.hasToken;
    if (!hasToken) {
      state = state.copyWith(status: AuthStatus.unauthenticated);
      return;
    }
    try {
      // Verifica con el backend que el token sigue siendo válido
      final user = await _ds.getMe();
      state = state.copyWith(status: _statusFor(user), user: user);
    } catch (_) {
      // Token expirado o inválido — limpiar y pedir login
      await _storage.clear();
      state = state.copyWith(status: AuthStatus.unauthenticated);
    }
  }

  /// Login con cédula y PIN.
  Future<void> login(String cedula, String pin) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _ds.login(cedula, pin);
      state = state.copyWith(
        status: _statusFor(user),
        user: user,
        isLoading: false,
        clearError: true,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.userMessage);
    } catch (_) {
      state = state.copyWith(
        isLoading: false,
        error: 'No se pudo conectar. Verifique su red e intente de nuevo.',
      );
    }
  }

  /// Confirma un PIN definitivo para las cuentas creadas por la oficina.
  Future<void> changePin(String pinActual, String nuevoPin) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _ds.changePin(pinActual, nuevoPin);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        isLoading: false,
        clearError: true,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.userMessage);
    } catch (_) {
      state = state.copyWith(
        isLoading: false,
        error: 'No se pudo conectar. Verifique su red e intente de nuevo.',
      );
    }
  }

  /// Logout completo:
  /// 1. Borra el JWT del almacenamiento seguro del dispositivo
  /// 2. Resetea el estado de la app a unauthenticated
  /// 3. AuthGate en main.dart redirige automáticamente al LoginScreen
  ///
  /// El usuario DEBE hacer login de nuevo — no hay forma de saltarse este paso.
  Future<void> logout() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      // Primero borrar el token del dispositivo
      await _ds.logout();
    } finally {
      // Aunque falle el servidor, el dispositivo debe salir de la sesión local.
      state = const AuthState(status: AuthStatus.unauthenticated);
    }
  }
}

// Provider global de autenticación
final authProvider = StateNotifierProvider<AuthNotifier, AuthState>(
  (_) => AuthNotifier(),
);

// Acceso directo al usuario actual desde cualquier widget
final currentUserProvider = Provider<UserModel?>(
  (ref) => ref.watch(authProvider).user,
);
