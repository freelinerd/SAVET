import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/constants/app_styles.dart';
import 'core/constants/app_colors.dart';
import 'core/providers/auth_provider.dart';
import './core/screens/login_screen.dart';
import 'core/screens/home_screen.dart';
import 'core/screens/change_pin_screen.dart';

void main() {
  runApp(const ProviderScope(child: SAVT()));
}

class SAVT extends StatelessWidget {
  const SAVT({Key? key}) : super(key: key);
  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Mi Hermandad',
      debugShowCheckedModeBanner: false,
      locale: const Locale('es', 'DO'),
      supportedLocales: const [Locale('es', 'DO'), Locale('en', 'US')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) {
        return MediaQuery(
          data: MediaQuery.of(context).copyWith(
            textScaler: MediaQuery.of(context).textScaler.clamp(
                  minScaleFactor: 1.0,
                  maxScaleFactor: 1.3,
                ),
          ),
          child: child!,
        );
      },
      theme: buildAppTheme(),
      home: const AuthGate(),
    );
  }
}

/// Escucha el estado de autenticación y redirige automáticamente.
class AuthGate extends ConsumerWidget {
  const AuthGate({Key? key}) : super(key: key);
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    switch (authState.status) {
      case AuthStatus.unknown:
        return const Scaffold(
          backgroundColor: AppColors.primaryNavy,
          body: Center(
              child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.shield, size: 70, color: AppColors.accentGold),
              SizedBox(height: 24),
              CircularProgressIndicator(color: AppColors.accentGold),
            ],
          )),
        );
      case AuthStatus.authenticated:
        return const HomeScreen();
      case AuthStatus.pinChangeRequired:
        return const ChangePinScreen();
      case AuthStatus.unauthenticated:
        return const LoginScreen();
    }
  }
}
