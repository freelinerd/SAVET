import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/auth_provider.dart';

class DigitalIdScreen extends ConsumerStatefulWidget {
  const DigitalIdScreen({Key? key}) : super(key: key);
  @override
  ConsumerState<DigitalIdScreen> createState() => _DigitalIdScreenState();
}

class _DigitalIdScreenState extends ConsumerState<DigitalIdScreen> {
  File? _profilePhoto;
  final _picker = ImagePicker();

  Future<void> _seleccionarFoto() async {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => SafeArea(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Padding(padding: const EdgeInsets.all(20),
          child: Text('Actualizar foto', style: AppStyles.sectionTitle.copyWith(fontSize: 20))),
        ListTile(
          leading: Container(padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: AppColors.navyLight, shape: BoxShape.circle),
            child: const Icon(Icons.camera_alt, color: AppColors.primaryNavy, size: 26)),
          title: const Text('Tomar foto', style: TextStyle(fontSize: 18)),
          onTap: () async {
            Navigator.pop(context);
            final img = await _picker.pickImage(source: ImageSource.camera, imageQuality: 85,
                preferredCameraDevice: CameraDevice.front);
            if (img != null) setState(() => _profilePhoto = File(img.path));
          },
        ),
        ListTile(
          leading: Container(padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: AppColors.successLight, shape: BoxShape.circle),
            child: const Icon(Icons.photo_library, color: AppColors.success, size: 26)),
          title: const Text('Elegir de la galería', style: TextStyle(fontSize: 18)),
          onTap: () async {
            Navigator.pop(context);
            final img = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
            if (img != null) setState(() => _profilePhoto = File(img.path));
          },
        ),
        const SizedBox(height: 16),
      ])),
    );
  }

  void _mostrarQR(String qrData) {
    showDialog(context: context, builder: (_) => Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Padding(padding: const EdgeInsets.all(28), child: Column(mainAxisSize: MainAxisSize.min, children: [
        const Text('Código de Verificación',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
        const SizedBox(height: 6),
        Text('Muestre este código al personal autorizado',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 14, color: AppColors.grey600)),
        const SizedBox(height: 20),
        Container(padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppColors.white,
            border: Border.all(color: AppColors.accentGold, width: 2),
            borderRadius: BorderRadius.circular(12)),
          child: QrImageView(data: qrData, version: QrVersions.auto, size: 200,
            backgroundColor: AppColors.white,
            eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: AppColors.primaryNavy))),
        const SizedBox(height: 20),
        SizedBox(width: double.infinity, height: 50,
          child: ElevatedButton(onPressed: () => Navigator.pop(context),
            child: const Text('Cerrar', style: TextStyle(fontSize: 18)))),
      ])),
    ));
  }

  void _confirmarLogout() {
    showDialog(context: context, builder: (_) => AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: const Text('¿Cerrar sesión?',
        style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
      content: const Text(
        'Su sesión terminará completamente. Tendrá que ingresar su cédula y PIN para volver a entrar.',
        style: TextStyle(fontSize: 16, height: 1.4)),
      actionsAlignment: MainAxisAlignment.spaceEvenly,
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancelar', style: TextStyle(fontSize: 16, color: AppColors.grey600))),
        ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.accentRed, foregroundColor: AppColors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
          onPressed: () async {
            Navigator.pop(context); // cierra el diálogo
            // logout() borra el token del dispositivo y AuthGate redirige al login
            await ref.read(authProvider.notifier).logout();
            if (!mounted) return;
            Navigator.of(context, rootNavigator: true).popUntil((route) => route.isFirst);
          },
          child: const Text('Sí, cerrar sesión',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold))),
      ],
    ));
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    if (user == null) return const Scaffold(body: Center(child: CircularProgressIndicator()));

    final qrData = 'https://hermandad.gob.do/verificar?cedula=${user.cedula}&id=${user.noAfiliado ?? ''}';

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Mi Perfil y Carnet', style: AppStyles.screenTitle),
        actions: [IconButton(
          icon: const Icon(Icons.qr_code_scanner, size: 26, color: AppColors.accentGold),
          onPressed: () => _mostrarQR(qrData))],
      ),
      body: SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.all(20), child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch, children: [

        // Badge disponible sin internet
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          margin: const EdgeInsets.only(bottom: 20),
          decoration: BoxDecoration(
            color: AppColors.successLight, borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.success.withOpacity(0.4))),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            const Icon(Icons.offline_bolt, size: 18, color: AppColors.success),
            const SizedBox(width: 8),
            Text('Disponible sin internet', style: TextStyle(
              fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.success)),
          ])),

        // ── CARNET ──────────────────────────────────────────────
        Container(
          decoration: BoxDecoration(
            color: AppColors.white, borderRadius: BorderRadius.circular(16),
            boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.12), blurRadius: 12, offset: const Offset(0, 5))],
            border: Border.all(color: AppColors.accentGold, width: 2.5)),
          child: Column(children: [
            // Header
            Container(width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
              decoration: const BoxDecoration(color: AppColors.primaryNavy,
                borderRadius: BorderRadius.only(topLeft: Radius.circular(14), topRight: Radius.circular(14))),
              child: Column(children: [
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Container(width: 28, height: 28,
                    decoration: BoxDecoration(shape: BoxShape.circle,
                      border: Border.all(color: AppColors.accentGold, width: 1.5)),
                    child: const Icon(Icons.shield, size: 16, color: AppColors.accentGold)),
                  const SizedBox(width: 8),
                  const Text('HERMANDAD DE VETERANOS',
                    style: TextStyle(color: AppColors.white, fontSize: 15, fontWeight: FontWeight.bold)),
                ]),
                const SizedBox(height: 2),
                const Text('PENSIONADOS FF.AA. Y P.N.',
                  style: TextStyle(color: AppColors.accentGold, fontSize: 12, letterSpacing: 1)),
              ])),

            // Body
            Padding(padding: const EdgeInsets.all(16), child: Row(
              crossAxisAlignment: CrossAxisAlignment.start, children: [
              // Foto
              GestureDetector(onTap: _seleccionarFoto, child: Stack(children: [
                Container(width: 100, height: 128,
                  decoration: BoxDecoration(color: AppColors.grey100, borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.accentGold, width: 1.5)),
                  clipBehavior: Clip.antiAlias,
                  child: _profilePhoto != null
                    ? Image.file(_profilePhoto!, fit: BoxFit.cover)
                    : const Icon(Icons.person, size: 70, color: AppColors.grey400)),
                Positioned(bottom: 0, left: 0, right: 0,
                  child: Container(padding: const EdgeInsets.symmetric(vertical: 5),
                    decoration: BoxDecoration(color: AppColors.primaryNavy.withOpacity(0.88),
                      borderRadius: const BorderRadius.only(
                        bottomLeft: Radius.circular(7), bottomRight: Radius.circular(7))),
                    child: const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                      Icon(Icons.camera_alt, color: AppColors.accentGold, size: 12),
                      SizedBox(width: 4),
                      Text('Foto', style: TextStyle(color: AppColors.white, fontSize: 11, fontWeight: FontWeight.bold)),
                    ]))),
              ])),
              const SizedBox(width: 14),
              // Datos
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (user.rango != null) Text(user.rango!,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: AppColors.primaryNavy)),
                Text(user.nombreCompleto,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold, color: AppColors.textDark, height: 1.2)),
                const SizedBox(height: 10),
                _CardField(label: 'CÉDULA', value: user.cedula),
                const SizedBox(height: 8),
                if (user.institucionOrigen != null) _CardField(label: 'ORIGEN', value: user.institucionOrigen!),
              ])),
            ])),

            // Footer
            Container(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(color: AppColors.navyLight,
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(14), bottomRight: Radius.circular(14))),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('CONDICIÓN', style: TextStyle(fontSize: 11, color: AppColors.grey600, fontWeight: FontWeight.bold)),
                  Text(user.condicion ?? 'Pensionado',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.success)),
                  if (user.noAfiliado != null)
                    Text('No. ${user.noAfiliado}',
                      style: const TextStyle(fontSize: 11, color: AppColors.grey600, letterSpacing: 0.5)),
                ]),
                GestureDetector(onTap: () => _mostrarQR(qrData),
                  child: Container(padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: AppColors.accentGold, width: 1.5)),
                    child: QrImageView(data: qrData, version: QrVersions.auto, size: 64,
                      backgroundColor: AppColors.white))),
              ])),
          ])),

        const SizedBox(height: 10),
        Center(child: Text('Toque el QR para ampliarlo',
          style: TextStyle(fontSize: 13, color: AppColors.grey400))),
        const SizedBox(height: 32),

        // ── INFORMACIÓN ──────────────────────────────────────────
        const Text('Información de Registro', style: AppStyles.sectionTitle),
        const SizedBox(height: 14),
        Card(child: Padding(padding: const EdgeInsets.all(8), child: Column(children: [
          if (user.noAfiliado != null) ...[
            _ProfileRow(icon: Icons.tag, label: 'No. de Afiliado', value: user.noAfiliado!),
            const Divider(height: 1)],
          if (user.pensionNumero != null) ...[
            _ProfileRow(icon: Icons.receipt_long, label: 'No. de Pension', value: user.pensionNumero!),
            const Divider(height: 1)],
          if (user.telefono != null) ...[
            _ProfileRow(icon: Icons.phone, label: 'Teléfono', value: user.telefono!),
            const Divider(height: 1)],
          if (user.email != null) ...[
            _ProfileRow(icon: Icons.email, label: 'Correo', value: user.email!),
            const Divider(height: 1)],
          if (user.cuentaTransferencia != null)
            _ProfileRow(icon: Icons.account_balance, label: 'Cuenta de depósito',
              value: user.cuentaTransferencia!),
        ]))),

        const SizedBox(height: 32),

        // ── CERRAR SESIÓN ────────────────────────────────────────
        SizedBox(height: 58, child: OutlinedButton.icon(
          style: OutlinedButton.styleFrom(
            foregroundColor: AppColors.accentRed,
            side: const BorderSide(color: AppColors.accentRed, width: 2),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
          onPressed: _confirmarLogout,
          icon: const Icon(Icons.logout, size: 26),
          label: const Text('Cerrar Sesión',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)))),
        const SizedBox(height: 20),
      ]))),
    );
  }
}

class _CardField extends StatelessWidget {
  final String label, value;
  const _CardField({required this.label, required this.value});
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Text(label, style: const TextStyle(fontSize: 10, color: AppColors.grey600, fontWeight: FontWeight.bold)),
    Text(value, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textDark)),
  ]);
}

class _ProfileRow extends StatelessWidget {
  final IconData icon;
  final String label, value;
  const _ProfileRow({required this.icon, required this.label, required this.value});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
    child: Row(children: [
      Container(padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(color: AppColors.navyLight, borderRadius: BorderRadius.circular(8)),
        child: Icon(icon, color: AppColors.primaryNavy, size: 22)),
      const SizedBox(width: 14),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: AppStyles.labelSmall),
        const SizedBox(height: 2),
        Text(value, style: const TextStyle(fontSize: 17, color: AppColors.textDark, fontWeight: FontWeight.w500)),
      ])),
    ]));
}
