import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:savet/core/screens/telemedicine_form_screen.dart';
import 'package:savet/widgets/panic_button.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/auth_provider.dart';
import 'help_screen.dart';
import 'services_hub_screen.dart';
import 'digital_id_screen.dart';
import 'payment_history_screen.dart';
import 'chatbot_screen.dart';
import 'dart:async';
import 'package:permission_handler/permission_handler.dart';
import 'package:geolocator/geolocator.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({Key? key}) : super(key: key);

  String _saludo() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Buenos días';
    if (h < 18) return 'Buenas tardes';
    return 'Buenas noches';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: Row(children: [
          Image.asset(
            'assets/savet_solo.png', // Asegúrate de que esta ruta sea correcta
            height: 40, // Tamaño ajustado para el AppBar
            fit: BoxFit.contain,
          ),
          SizedBox(width: 30),
          Image.asset(
            'assets/savet_logo.png', // Asegúrate de que esta ruta sea correcta
            height: 45, // Tamaño ajustado para el AppBar
            fit: BoxFit.contain,
          ),
          const SizedBox(width: 5),
        ]),
        actions: [
          TextButton.icon(
              onPressed: () => Navigator.push(context,
                  MaterialPageRoute(builder: (_) => const DigitalIdScreen())),
              icon: const Icon(Icons.person_outline,
                  size: 26, color: AppColors.white),
              label: const Text('Mi Perfil',
                  style: TextStyle(
                      fontSize: 15,
                      color: AppColors.white,
                      fontWeight: FontWeight.bold))),
        ],
      ),
      body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(24), children: [
        Container(
            padding: const EdgeInsets.all(20),
            margin: const EdgeInsets.only(bottom: 28),
            decoration: BoxDecoration(
                color: AppColors.primaryNavy,
                borderRadius: BorderRadius.circular(16)),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${_saludo()}, ${user?.nombre ?? ''}',
                  style: const TextStyle(
                      fontSize: 21,
                      fontWeight: FontWeight.bold,
                      color: AppColors.white)),
              const SizedBox(height: 4),
              const Text('¿En qué podemos ayudarle hoy?',
                  style: TextStyle(fontSize: 16, color: AppColors.grey200)),
            ])),
        _ActionCard(
            title: 'Solicitar Servicio',
            subtitle: 'Médico, legal o administrativo',
            imagePath: 'assets/logo_hermandad.png',
            iconColor: AppColors.success,
            onTap: () => Navigator.push(context,
                MaterialPageRoute(builder: (_) => const ServicesHubScreen()))),
        const PanicButton(),
        const SizedBox(height: 20),
        _ActionCard(
            title: 'Telemedicina',
            subtitle: 'Consultas y citas',
            imagePath: 'assets/tele_logo.png',
            iconColor: Colors.blue,
            onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => const TelemedicineFormScreen()))),
        _ActionCard(
            title: 'Consultar estados',
            subtitle: 'Ver estados y descargar volantes',
            icon: Icons.savings_outlined,
            iconColor: AppColors.warning,
            onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => const PaymentHistoryScreen()))),
        _ActionCard(
            title: 'Ayuda y Contacto',
            subtitle: 'Llámenos o consulte preguntas',
            icon: Icons.support_agent_rounded,
            iconColor: AppColors.accentRed,
            onTap: () => Navigator.push(context,
                MaterialPageRoute(builder: (_) => const HelpScreen()))),
        const SizedBox(
          height: 60,
        )
      ])),
      floatingActionButton: SizedBox(
          height: 65,
          child: FloatingActionButton.extended(
              onPressed: () => Navigator.push(context,
                  MaterialPageRoute(builder: (_) => const ChatbotScreen())),
              backgroundColor: AppColors.success,
              icon:
                  const Icon(Icons.smart_toy, size: 30, color: AppColors.white),
              label: const Text('Asistente Virtual',
                  style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: AppColors.white)))),
    );
  }
}

class _ActionCard extends StatelessWidget {
  final String title, subtitle;
  final IconData? icon; // 👈 Ahora es opcional
  final String? imagePath; // 👈 Nueva variable para tu imagen
  final Color iconColor;
  final VoidCallback onTap;

  const _ActionCard(
      {required this.title,
      required this.subtitle,
      this.icon,
      this.imagePath,
      required this.iconColor,
      required this.onTap});

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 20),
        child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(16),
            child: Padding(
                padding:
                    const EdgeInsets.symmetric(vertical: 24, horizontal: 20),
                child: Row(children: [
                  Container(
                      padding: const EdgeInsets.all(5),
                      decoration: BoxDecoration(
                          color: iconColor.withOpacity(0.1),
                          shape: BoxShape.circle),
                      child: imagePath != null
                          // Si pasas una imagen, usa esto:
                          ? Image.asset(imagePath!,
                              width: 63, height: 63, fit: BoxFit.contain)
                          // Si no pasas imagen, usa el ícono tradicional:
                          : Icon(icon, size: 63, color: iconColor)),
                  const SizedBox(width: 20),
                  Expanded(
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                        Text(title, style: AppStyles.cardTitle),
                        const SizedBox(height: 4),
                        Text(subtitle, style: AppStyles.cardSubtitle),
                      ])),
                  const Icon(Icons.chevron_right,
                      size: 36, color: AppColors.grey400),
                ]))),
      );
}
