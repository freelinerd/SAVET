import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:savet/core/providers/auth_provider.dart';
import 'package:savet/core/screens/digital_id_screen.dart';
import 'package:savet/data/models/user_model.dart';

const _testUser = UserModel(
  id: '1',
  nombre: 'Juan',
  apellido: 'Prueba',
  cedula: '001-0000000-1',
  rol: 'member',
  noAfiliado: 'HER-TEST',
  condicion: 'Pensionado',
);

class _TestAuthNotifier extends AuthNotifier {
  _TestAuthNotifier() : super();

  void authenticate() {
    state = const AuthState(
      status: AuthStatus.authenticated,
      user: _testUser,
    );
  }

  @override
  Future<void> logout() async {
    state = const AuthState(status: AuthStatus.unauthenticated);
  }
}

class _TestAuthGate extends ConsumerWidget {
  const _TestAuthGate();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    if (auth.status == AuthStatus.unauthenticated) {
      return const Scaffold(body: Center(child: Text('LOGIN_TEST')));
    }

    return Scaffold(
      body: Center(
        child: ElevatedButton(
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const DigitalIdScreen(),
            ),
          ),
          child: const Text('Abrir carnet'),
        ),
      ),
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  testWidgets('logout confirmado vuelve al login sin dejar spinner encima',
      (tester) async {
    final auth = _TestAuthNotifier();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith((ref) => auth),
        ],
        child: const MaterialApp(home: _TestAuthGate()),
      ),
    );
    await tester.pumpAndSettle();

    auth.authenticate();
    await tester.pumpAndSettle();

    await tester.tap(find.text('Abrir carnet'));
    await tester.pumpAndSettle();

    final logoutButton = find.text('Cerrar Sesión');
    await tester.ensureVisible(logoutButton);
    await tester.tap(logoutButton);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Sí, cerrar sesión'));
    await tester.pumpAndSettle();

    expect(find.text('LOGIN_TEST'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });
}
