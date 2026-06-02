import 'package:action_slider/action_slider.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '/core/constants/app_colors.dart';
import '/core/services/api_client.dart';
import '/core/services/location_permission_service.dart';
import 'alert_success_widget.dart';

class EmergencyDialog extends StatefulWidget {
  const EmergencyDialog({Key? key}) : super(key: key);

  @override
  State<EmergencyDialog> createState() => _EmergencyDialogState();
}

class _EmergencyDialogState extends State<EmergencyDialog> {
  bool _alertaEnviada = false;

  Future<bool> _confirmarEnvioSinUbicacion(String mensaje) async {
    if (!mounted) return false;
    final result = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: const Text(
          'Ubicacion no disponible',
          style: TextStyle(
            color: AppColors.primaryNavy,
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          mensaje,
          style: const TextStyle(fontSize: 17, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Enviar de todos modos'),
          ),
        ],
      ),
    );
    return result == true;
  }

  Future<void> _enviarSOS(dynamic controller) async {
    controller.loading();

    final location =
        await LocationPermissionService.instance.getEmergencyPosition();

    if (location.status == LocationRequestStatus.deniedForever) {
      controller.reset();
      final continuar = await _confirmarEnvioSinUbicacion(
        'La ubicacion esta bloqueada para SAVET. Puede enviar la alerta ahora sin coordenadas. Luego puede habilitar el permiso desde Ajustes.',
      );
      if (!continuar) return;
      controller.loading();
    }

    if (location.status == LocationRequestStatus.servicesDisabled) {
      controller.reset();
      final continuar = await _confirmarEnvioSinUbicacion(
        'El GPS del telefono esta apagado. Puede enviar la alerta ahora sin coordenadas. El equipo usara su informacion de contacto.',
      );
      if (!continuar) return;
      controller.loading();
    }

    if (location.status == LocationRequestStatus.denied ||
        location.status == LocationRequestStatus.unavailable) {
      controller.reset();
      final continuar = await _confirmarEnvioSinUbicacion(
        'No se pudo obtener la ubicacion. Puede enviar la alerta sin coordenadas, pero el equipo tendra menos informacion para asistirle.',
      );
      if (!continuar) return;
      controller.loading();
    }

    try {
      await ApiClient.instance.post('/emergencias', {
        'latitud': location.position?.latitude,
        'longitud': location.position?.longitude,
      });

      HapticFeedback.heavyImpact();
      controller.success();
      await Future.delayed(const Duration(milliseconds: 1000));

      if (mounted) setState(() => _alertaEnviada = true);

      await Future.delayed(const Duration(milliseconds: 3500));
      if (mounted) Navigator.pop(context);
    } catch (e) {
      controller.reset();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error al enviar SOS: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      elevation: 0,
      insetPadding: const EdgeInsets.all(16),
      child: _alertaEnviada ? const AlertSuccessWidget() : _buildSliderPanel(),
    );
  }

  Widget _buildSliderPanel() {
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
            'NECESITA AYUDA?',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: Color(0xFF0B2C6E),
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Al confirmar, se pedira permiso para compartir su ubicacion actual con nuestro equipo de respuesta.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 16,
              height: 1.4,
              color: Color(0xFF1A1A2E),
            ),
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
            action: _enviarSOS,
            child: const Text(
              '     Deslizar y pedir ayuda',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: Color(0xFF0B2C6E),
              ),
            ),
          ),
          const SizedBox(height: 16),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Cancelar',
              style: TextStyle(color: Colors.grey, fontSize: 16),
            ),
          ),
        ],
      ),
    );
  }
}
