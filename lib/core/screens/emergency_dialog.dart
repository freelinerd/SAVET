import 'package:flutter/material.dart';
import 'package:action_slider/action_slider.dart';
import 'package:geolocator/geolocator.dart';
import 'package:permission_handler/permission_handler.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/services/api_client.dart';

class EmergencyDialog extends StatelessWidget {
  const EmergencyDialog({Key? key}) : super(key: key);

  Future<Position?> _obtenerUbicacion() async {
    // Verificar permiso
    var status = await Permission.location.status;
    if (status.isDenied) {
      status = await Permission.location.request();
    }
    if (!status.isGranted) return null;

    // Verificar que el servicio GPS esté activo
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) return null;

    return await Geolocator.getCurrentPosition(
      desiredAccuracy: LocationAccuracy.high,
      timeLimit: const Duration(seconds: 10),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [

          // Ícono pulsante
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              color: AppColors.redLight, shape: BoxShape.circle),
            child: const Icon(Icons.warning_amber_rounded,
              color: AppColors.accentRed, size: 60)),
          const SizedBox(height: 20),

          const Text('¿NECESITA AYUDA?',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold,
              color: AppColors.primaryNavy)),
          const SizedBox(height: 16),

          const Text(
            'Al confirmar, se enviará su ubicación actual y datos de contacto '
            'a nuestro equipo de respuesta.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 16, height: 1.4, color: AppColors.textDark)),
          const SizedBox(height: 30),

          // Slider de confirmación
          ActionSlider.standard(
            height: 65,
            width: double.infinity,
            backgroundColor: AppColors.grey100,
            toggleColor: AppColors.accentRed,
            icon: const Icon(Icons.arrow_forward_ios, color: Colors.white),
            loadingIcon: const CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
            successIcon: const Icon(Icons.check, color: Colors.white),
            action: (controller) async {
              controller.loading();

              try {
                // 1. Obtener GPS
                final position = await _obtenerUbicacion();

                // 2. Enviar alerta al backend
                await ApiClient.instance.post('/emergencias', {
                  'latitud':  position?.latitude  ?? 0.0,
                  'longitud': position?.longitude ?? 0.0,
                });

                controller.success();
                await Future.delayed(const Duration(milliseconds: 800));

                if (context.mounted) {
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: const Text(
                        '🚨 Alerta enviada. El equipo fue notificado.',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                      backgroundColor: AppColors.accentRed,
                      duration: const Duration(seconds: 4),
                      behavior: SnackBarBehavior.floating,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                  );
                }
              } on ApiException catch (e) {
                debugPrint('Error enviando alerta: ${e.message}');
                await Future.delayed(const Duration(milliseconds: 500));
                controller.reset();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                    content: Text(e.userMessage),
                    backgroundColor: AppColors.accentRed,
                    behavior: SnackBarBehavior.floating));
                }
              } catch (e) {
                debugPrint('Error GPS/red: $e');
                // Si falla GPS, intentar enviar igual con coordenadas 0
                try {
                  await ApiClient.instance.post('/emergencias', {
                    'latitud': 0.0, 'longitud': 0.0,
                  });
                  controller.success();
                  await Future.delayed(const Duration(milliseconds: 800));
                  if (context.mounted) Navigator.pop(context);
                } catch (_) {
                  controller.reset();
                }
              }
            },
            child: const Text('      Deslizar para pedir ayuda',
              style: TextStyle(fontWeight: FontWeight.bold,
                fontSize: 16, color: AppColors.primaryNavy)),
          ),

          const SizedBox(height: 16),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancelar',
              style: TextStyle(color: AppColors.grey600, fontSize: 16))),
        ]),
      ),
    );
  }
}
