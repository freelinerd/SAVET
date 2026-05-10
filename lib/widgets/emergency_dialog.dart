// emergency_dialog.dart
import 'package:flutter/material.dart';
import 'package:action_slider/action_slider.dart';
import 'package:geolocator/geolocator.dart';
import 'package:flutter/services.dart'; // Para la vibración
import '/core/constants/app_colors.dart';
// Asegúrate de importar el nuevo widget
import 'alert_success_widget.dart'; 

class EmergencyDialog extends StatefulWidget {
  const EmergencyDialog({Key? key}) : super(key: key);

  @override
  State<EmergencyDialog> createState() => _EmergencyDialogState();
}

class _EmergencyDialogState extends State<EmergencyDialog> {
  // Estado para controlar qué pantalla se muestra
  bool _alertaEnviada = false;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      // Mantenemos el fondo transparente y sin márgenes para que se vea la animación
      backgroundColor: Colors.transparent,
      elevation: 0,
      insetPadding: const EdgeInsets.all(16),
      
      // Si la alerta ya se envió, mostramos el Widget de Éxito, sino el Slider
      child: _alertaEnviada 
        ? const AlertSuccessWidget() 
        : _buildSliderPanel(context),
    );
  }

  // --- El panel original del Slider ---
  Widget _buildSliderPanel(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 10),
          )
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              color: Color(0xFFFFEBEE),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.warning_amber_rounded,
              color: AppColors.accentRed,
              size: 60,
            ),
          ),
          const SizedBox(height: 20),
          const Text(
            '¿NECESITA AYUDA?',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Color(0xFF0B2C6E)),
          ),
          const SizedBox(height: 16),
          const Text(
            'Al confirmar, se enviará su ubicación actual y datos de contacto a nuestro equipo de respuesta inmediata.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 16, height: 1.4, color: Color(0xFF1A1A2E)),
          ),
          const SizedBox(height: 30),

          ActionSlider.standard(
            height: 65,
            width: double.infinity,
            backgroundColor: const Color(0xFFF5F5F5),
            toggleColor: AppColors.accentRed,
            icon: const Icon(Icons.arrow_forward_ios, color: Colors.white),
            loadingIcon: const CircularProgressIndicator(color: Colors.white),
            successIcon: const Icon(Icons.check, color: Colors.white),
            action: (controller) async {
              controller.loading();
              try {
                // Captura de ubicación real
                Position position = await Geolocator.getCurrentPosition(
                  desiredAccuracy: LocationAccuracy.high,
                );

                // --- INTEGRACIÓN: Envío real a API de Hermandad ---
                // await ref.read(emergencyProvider.notifier).sendAlert(position);
                debugPrint('Alerta enviada: ${position.latitude}, ${position.longitude}');
                
                // 1. Feedback Táctil (Vibración)
                HapticFeedback.heavyImpact(); // Vibración fuerte y satisfactoria
                
                controller.success();
                await Future.delayed(const Duration(milliseconds: 500));
                
                // 2. Feedback Visual: Cambiamos al Widget de Éxito
                if (mounted) {
                  setState(() => _alertaEnviada = true);
                }
                
                // 3. Feedback Automático: Cierre tras 3.5 segundos
                await Future.delayed(const Duration(milliseconds: 3500));
                if (mounted && context.mounted) {
                  Navigator.pop(context);
                }

              } catch (e) {
                controller.reset();
                debugPrint('Error de emergencia: $e');
              }
            },
            child: const Text(
              '     Deslizar y pedir ayuda',
              style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF0B2C6E)),
            ),
          ),

          const SizedBox(height: 16),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Cancelar', 
              style: TextStyle(color: Colors.grey, fontSize: 16)
            ),
          ),
        ],
      ),
    );
  }
}