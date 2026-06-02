import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../constants/app_colors.dart';
import '../providers/auth_provider.dart';

class ChangePinScreen extends ConsumerStatefulWidget {
  const ChangePinScreen({super.key});

  @override
  ConsumerState<ChangePinScreen> createState() => _ChangePinScreenState();
}

class _ChangePinScreenState extends ConsumerState<ChangePinScreen> {
  final _formKey = GlobalKey<FormState>();
  final _currentController = TextEditingController();
  final _newController = TextEditingController();
  final _confirmController = TextEditingController();

  @override
  void dispose() {
    _currentController.dispose();
    _newController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  String? _validatePin(String? value) {
    if (value == null || !RegExp(r'^\d{4}$').hasMatch(value)) {
      return 'Escriba un PIN de 4 numeros.';
    }
    return null;
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_newController.text == _currentController.text) {
      _showMessage('El nuevo PIN debe ser diferente al PIN temporal.');
      return;
    }
    if (_newController.text != _confirmController.text) {
      _showMessage('Los nuevos PIN no coinciden.');
      return;
    }
    await ref.read(authProvider.notifier).changePin(
          _currentController.text,
          _newController.text,
        );
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final error = auth.error;
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        title: const Text('Crear nuevo PIN'),
        backgroundColor: AppColors.primaryNavy,
        foregroundColor: AppColors.white,
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Icon(
                          Icons.lock_reset_rounded,
                          size: 64,
                          color: AppColors.primaryNavy,
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'Proteja su cuenta',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            color: AppColors.textDark,
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'El PIN que recibio es temporal. Cree un PIN personal de 4 numeros antes de continuar.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 17, height: 1.4),
                        ),
                        if (error != null) ...[
                          const SizedBox(height: 16),
                          Container(
                            padding: const EdgeInsets.all(12),
                            color: AppColors.errorLight,
                            child: Text(
                              error,
                              style: const TextStyle(color: AppColors.redDark),
                            ),
                          ),
                        ],
                        const SizedBox(height: 24),
                        _pinField(
                          controller: _currentController,
                          label: 'PIN temporal',
                        ),
                        const SizedBox(height: 16),
                        _pinField(
                          controller: _newController,
                          label: 'Nuevo PIN',
                        ),
                        const SizedBox(height: 16),
                        _pinField(
                          controller: _confirmController,
                          label: 'Repita el nuevo PIN',
                        ),
                        const SizedBox(height: 24),
                        FilledButton.icon(
                          onPressed: auth.isLoading ? null : _submit,
                          icon: auth.isLoading
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: AppColors.white,
                                  ),
                                )
                              : const Icon(Icons.check_circle_outline),
                          label: const Padding(
                            padding: EdgeInsets.symmetric(vertical: 14),
                            child: Text(
                              'Guardar mi nuevo PIN',
                              style: TextStyle(fontSize: 17),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextButton.icon(
                          onPressed: auth.isLoading
                              ? null
                              : () => ref.read(authProvider.notifier).logout(),
                          icon: const Icon(Icons.logout),
                          label: const Text('Salir'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _pinField({
    required TextEditingController controller,
    required String label,
  }) {
    return TextFormField(
      controller: controller,
      obscureText: true,
      keyboardType: TextInputType.number,
      maxLength: 4,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      validator: _validatePin,
      style: const TextStyle(fontSize: 20, letterSpacing: 6),
      decoration: InputDecoration(
        labelText: label,
        counterText: '',
        border: const OutlineInputBorder(),
        prefixIcon: const Icon(Icons.pin_outlined),
      ),
    );
  }
}
