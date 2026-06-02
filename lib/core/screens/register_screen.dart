import 'package:flutter/material.dart';

import '/core/constants/app_colors.dart';

class RegisterScreen extends StatelessWidget {
  const RegisterScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        foregroundColor: AppColors.white,
        title: const Text('Solicitar acceso'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(
                    Icons.support_agent,
                    size: 88,
                    color: AppColors.primaryNavy,
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'Le ayudamos a crear su acceso',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: AppColors.primaryNavy,
                      fontSize: 25,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Para proteger su cuenta, un representante de la '
                    'Hermandad validará sus datos y le entregará un PIN '
                    'temporal.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: AppColors.grey600,
                      fontSize: 17,
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 28),
                  const _AccessStep(
                    number: '1',
                    title: 'Llame o visite la Hermandad',
                    text: 'Un representante le ayudará con el registro.',
                  ),
                  const _AccessStep(
                    number: '2',
                    title: 'Tenga su cédula disponible',
                    text: 'La usaremos para confirmar que sus datos sean '
                        'correctos.',
                  ),
                  const _AccessStep(
                    number: '3',
                    title: 'Reciba su PIN temporal',
                    text: 'Podrá entrar a la aplicación inmediatamente.',
                  ),
                  const SizedBox(height: 8),
                  const _Notice(
                    text: 'Al entrar por primera vez, la aplicación le pedirá '
                        'crear un PIN personal.',
                  ),
                  const SizedBox(height: 22),
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.white,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.grey200),
                    ),
                    child: const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hermandad de Veteranos Pensionados',
                          style: TextStyle(
                            color: AppColors.primaryNavy,
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        SizedBox(height: 14),
                        _ContactLine(
                          icon: Icons.phone_outlined,
                          text: '(809) 682-8266',
                        ),
                        SizedBox(height: 10),
                        _ContactLine(
                          icon: Icons.phone_outlined,
                          text: '(809) 688-6461',
                        ),
                        SizedBox(height: 10),
                        _ContactLine(
                          icon: Icons.schedule_outlined,
                          text: 'Lunes a viernes, 8:00 a. m. a 4:00 p. m.',
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    height: 54,
                    child: ElevatedButton.icon(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.arrow_back),
                      label: const Text(
                        'Volver al inicio',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primaryNavy,
                        foregroundColor: AppColors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _AccessStep extends StatelessWidget {
  final String number;
  final String title;
  final String text;

  const _AccessStep({
    required this.number,
    required this.title,
    required this.text,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 38,
            height: 38,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: AppColors.primaryNavy,
              shape: BoxShape.circle,
            ),
            child: Text(
              number,
              style: const TextStyle(
                color: AppColors.white,
                fontSize: 18,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: AppColors.textDark,
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  text,
                  style: const TextStyle(
                    color: AppColors.grey600,
                    fontSize: 16,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  final String text;

  const _Notice({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.navyLight,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.lock_outline,
            color: AppColors.primaryNavy,
            size: 24,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                color: AppColors.primaryNavy,
                fontSize: 16,
                height: 1.35,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ContactLine extends StatelessWidget {
  final IconData icon;
  final String text;

  const _ContactLine({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: AppColors.primaryNavy, size: 22),
        const SizedBox(width: 10),
        Expanded(
          child: SelectableText(
            text,
            style: const TextStyle(
              color: AppColors.textDark,
              fontSize: 16,
              height: 1.3,
            ),
          ),
        ),
      ],
    );
  }
}
