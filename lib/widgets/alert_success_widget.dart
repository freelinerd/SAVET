// alert_success_widget.dart
import 'package:flutter/material.dart';
import '/core/constants/app_colors.dart';

class AlertSuccessWidget extends StatelessWidget {
  const AlertSuccessWidget({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // 1. ÍCONO DE ÉXITO ANIMADO
          // Un círculo verde con un check grande
          Container(
            padding: const EdgeInsets.all(20),
            decoration: const BoxDecoration(
              color: AppColors.successLight, // Un verde clarito
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.check_circle_outline,
              color: AppColors.success, // El verde principal
              size: 80,
            ),
          ),
          const SizedBox(height: 24),

          // 2. TÍTULO DE IMPACTO
          const Text(
            '¡ALERTA RECIBIDA!',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: AppColors.primaryNavy,
              letterSpacing: 1.1,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),

          // 3. TEXTO TRANQUILIZADOR
          const Text(
            'Nuestro equipo de respuesta ha sido notificado y está en camino.\n\nMantenga la calma y espere su llamada.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 17,
              height: 1.5,
              color: AppColors.textDark,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 32),
          
          // 4. INDICADOR DE PROGRESO (Para indicar cierre automático)
          const LinearProgressIndicator(
            color: AppColors.success,
            backgroundColor: AppColors.grey100,
          ),
          const SizedBox(height: 8),
          const Text(
            'Cerrando automáticamente...',
            style: TextStyle(color: AppColors.successLights, fontSize: 13),
          ),
        ],
      ),
    );
  }
}