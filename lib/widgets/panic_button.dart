import 'package:flutter/material.dart';
import '/core/constants/app_colors.dart';
import 'emergency_dialog.dart';

class PanicButton extends StatelessWidget {
  const PanicButton({Key? key}) : super(key: key);

  void _abrirPanelEmergencia(BuildContext context) {
    showDialog(
      context: context,
      barrierDismissible: false, // El usuario debe elegir: Slider o Cancelar
      builder: (context) => const EmergencyDialog(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => _abrirPanelEmergencia(context),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 20),
        decoration: BoxDecoration(
          color: AppColors.accentRed,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: AppColors.accentRed.withOpacity(0.4),
              blurRadius: 12,
              offset: const Offset(0, 6),
            )
          ],
        ),
        child: Column(
          children: const [
            Icon(Icons.warning_rounded, color: Colors.white, size: 54),
            SizedBox(height: 12),
            Text(
              'S.O.S. / PÁNICO',
              style: TextStyle(
                color: Colors.white, 
                fontSize: 24, 
                fontWeight: FontWeight.bold, 
                letterSpacing: 1.2
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'Presionar en caso de emergencia',
              style: TextStyle(color: Colors.white70, fontSize: 16),
            ),
          ],
        ),
      ),
    );
  }
}