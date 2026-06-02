import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/auth_provider.dart';
import 'register_screen.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({Key? key}) : super(key: key);
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _cedulaController = TextEditingController();
  final _pinController = TextEditingController();
  bool _pinVisible = false;

  Future<void> _iniciarSesion() async {
    await ref
        .read(authProvider.notifier)
        .login(_cedulaController.text, _pinController.text);
    final error = ref.read(authProvider).error;
    if (error != null && mounted) HapticFeedback.mediumImpact();
  }

  void _mostrarRecuperarPin() {
    showDialog(
        context: context,
        builder: (_) => AlertDialog(
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16)),
              title: const Row(children: [
                Icon(Icons.lock_reset, size: 36, color: AppColors.primaryNavy),
                SizedBox(width: 12),
                Text('Recuperar PIN', style: TextStyle(fontSize: 22)),
              ]),
              content: const Text(
                  'Para recuperar su PIN comuníquese con nuestra oficina:\n\n'
                  '📞 (809) 682-8266\n\n'
                  'Lunes a viernes · 8:00 a.m. – 4:00 p.m.',
                  style: TextStyle(fontSize: 18, height: 1.5)),
              actionsAlignment: MainAxisAlignment.center,
              actions: [
                SizedBox(
                    width: double.infinity,
                    height: 55,
                    child: ElevatedButton(
                        onPressed: () => Navigator.pop(context),
                        child: const Text('Entendido',
                            style: TextStyle(fontSize: 20))))
              ],
            ));
  }

  @override
  void dispose() {
    _cedulaController.dispose();
    _pinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLoading = ref.watch(authProvider).isLoading;
    final error = ref.watch(authProvider).error;

    return Scaffold(
      resizeToAvoidBottomInset: false,
      backgroundColor: Colors.transparent,
      body: Stack(
        fit: StackFit.expand,
        children: [
          // ── CAPA 1: Imagen de Fondo ──
          Image.asset(
            'assets/bk_app.png',
            fit: BoxFit.cover,
          ),

          // ── CAPA 2: Efecto Blur (Vidrio esmerilado) ──
          BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 8.0, sigmaY: 8.0),
            child: Container(
              color: Colors.white.withOpacity(0.35),
            ),
          ),

          // ── CAPA 3: Contenido ──
          SafeArea(
            child: SizedBox(
              height: double.infinity,
              child: SingleChildScrollView(
                // ¡AQUÍ ESTÁ EL SECRETO! Quitamos el padding global.
                // Ahora la columna principal ocupa toda la pantalla de borde a borde.
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(height: MediaQuery.of(context).size.height * 0.05),

                    // --- LOGO TOTALMENTE LIBERADO ---
                    // Ahora sí puedes ponerle el ancho y alto que quieras (ej. 250, 300, etc.)
                    // y crecerá hasta chocar con los bordes físicos del teléfono.
                    Padding(
                      padding: const EdgeInsets.only(bottom: 16.0),
                      child: Image.asset(
                        'assets/savet_logo.png',
                        width:
                            150, // Prueba cambiar esto ahora, verás que sí obedece
                        height: 150,
                        fit: BoxFit.contain,
                      ),
                    ),
                    SizedBox(
                      height: 12,
                    ),
                    Padding(
                      padding: const EdgeInsets.only(bottom: 16.0),
                      child: Image.asset(
                        'assets/savet_title.png',
                        width:
                            125, // Prueba cambiar esto ahora, verás que sí obedece
                        height: 125,
                        fit: BoxFit.contain,
                      ),
                    ),

                    // --- TODO LO DEMÁS EN UNA JAULA SEGURA ---
                    // Envolvemos el texto y el cuadro blanco en un Padding para que
                    // ellos sí respeten los márgenes elegantes de los lados.
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24.0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          // --- INICIO DEL CUADRO BLANCO (SOLO INPUTS) ---
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 20, vertical: 28),
                            decoration: BoxDecoration(
                              color: AppColors.white,
                              borderRadius: BorderRadius.circular(20),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withOpacity(0.15),
                                  blurRadius: 20,
                                  offset: const Offset(0, 10),
                                ),
                              ],
                            ),
                            child: Column(
                              children: [
                                TextField(
                                  controller: _cedulaController,
                                  keyboardType: TextInputType.number,
                                  style: const TextStyle(
                                      fontSize: 22, letterSpacing: 1.2),
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly,
                                    LengthLimitingTextInputFormatter(11),
                                    _CedulaFormatter()
                                  ],
                                  decoration: AppStyles.inputDecoration(
                                      'Número de Cédula',
                                      icon: Icons.badge,
                                      hint: '000-0000000-0'),
                                ),
                                const SizedBox(height: 24),
                                TextField(
                                  controller: _pinController,
                                  keyboardType: TextInputType.number,
                                  obscureText: !_pinVisible,
                                  maxLength: 4,
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly
                                  ],
                                  style: const TextStyle(
                                      fontSize: 24, letterSpacing: 8),
                                  onSubmitted: (_) => _iniciarSesion(),
                                  decoration: AppStyles.inputDecoration(
                                          'PIN de Seguridad',
                                          icon: Icons.lock)
                                      .copyWith(
                                          counterText: '',
                                          suffixIcon: IconButton(
                                              icon: Icon(
                                                  _pinVisible
                                                      ? Icons.visibility_off
                                                      : Icons.visibility,
                                                  size: 28,
                                                  color: AppColors.grey600),
                                              onPressed: () => setState(() =>
                                                  _pinVisible = !_pinVisible))),
                                ),
                              ],
                            ),
                          ),
                          // --- FIN DEL CUADRO BLANCO ---

                          const SizedBox(height: 32),

                          // --- ELEMENTOS INFERIORES ---
                          if (error != null)
                            Container(
                              padding: const EdgeInsets.all(14),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(
                                color: AppColors.redLight,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                    color:
                                        AppColors.accentRed.withOpacity(0.4)),
                                boxShadow: [
                                  BoxShadow(
                                      color: Colors.black.withOpacity(0.1),
                                      blurRadius: 8)
                                ],
                              ),
                              child: Row(children: [
                                const Icon(Icons.error_outline,
                                    color: AppColors.accentRed, size: 24),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    error,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      color: AppColors.accentRed,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ]),
                            ),

                          SizedBox(
                            height: 60,
                            child: ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(16)),
                                elevation: 4,
                              ),
                              onPressed: isLoading ? null : _iniciarSesion,
                              child: isLoading
                                  ? const CircularProgressIndicator(
                                      color: AppColors.white)
                                  : const Text('Ingresar',
                                      style: TextStyle(
                                          fontSize: 20,
                                          fontWeight: FontWeight.bold)),
                            ),
                          ),
                          const SizedBox(height: 16),

                          TextButton(
                            onPressed: _mostrarRecuperarPin,
                            style: TextButton.styleFrom(
                              backgroundColor: Colors.white.withOpacity(0.5),
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12)),
                            ),
                            child: const Padding(
                              padding: EdgeInsets.symmetric(vertical: 4.0),
                              child: Text(
                                '¿Olvidó su PIN? Toque aquí',
                                style: TextStyle(
                                  fontSize: 17,
                                  color: AppColors.primaryNavy,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),

                          TextButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => const RegisterScreen(),
                                ),
                              );
                            },
                            style: TextButton.styleFrom(
                              backgroundColor:
                                  AppColors.primaryNavy.withOpacity(0.08),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            child: const Padding(
                              padding: EdgeInsets.symmetric(vertical: 4.0),
                              child: Text(
                                '¿No tiene cuenta? Solicite acceso',
                                style: TextStyle(
                                  fontSize: 17,
                                  color: AppColors.primaryNavy,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ),

                          const SizedBox(height: 20),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CedulaFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue nv) {
    final text = nv.text;
    if (nv.selection.baseOffset == 0) return nv;
    final buf = StringBuffer();
    for (int i = 0; i < text.length; i++) {
      buf.write(text[i]);
      final n = i + 1;
      if ((n == 3 || n == 10) && n != text.length) buf.write('-');
    }
    final s = buf.toString();
    return nv.copyWith(
        text: s, selection: TextSelection.collapsed(offset: s.length));
  }
}
