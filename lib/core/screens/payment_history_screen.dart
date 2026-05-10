import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/auth_provider.dart';

class PaymentHistoryScreen extends ConsumerWidget {
  const PaymentHistoryScreen({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);

    // Datos de pago vienen del perfil del usuario (SocioPensionado)
    // TODO Fase 2: agregar endpoint GET /api/payments con historial completo
    final tieneCuenta = user?.cuentaTransferencia != null &&
        user!.cuentaTransferencia!.isNotEmpty;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Mis Pagos', style: AppStyles.screenTitle),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [

            // ── Banner informativo ──────────────────────────────────
            Container(
              padding: const EdgeInsets.all(18),
              margin: const EdgeInsets.only(bottom: 24),
              decoration: BoxDecoration(
                color: AppColors.navyLight,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.primaryNavy.withOpacity(0.2)),
              ),
              child: Row(children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: const BoxDecoration(
                      color: AppColors.primaryNavy, shape: BoxShape.circle),
                  child: const Icon(Icons.info_outline,
                      color: AppColors.accentGold, size: 22),
                ),
                const SizedBox(width: 14),
                const Expanded(
                  child: Text(
                    'Los pagos se realizan entre los días 18 y 25 de cada mes. '
                    'Si cae feriado, el siguiente día laborable.',
                    style: TextStyle(
                        fontSize: 15, color: AppColors.primaryNavy, height: 1.4),
                  ),
                ),
              ]),
            ),

            // ── Cuenta de depósito ──────────────────────────────────
            if (tieneCuenta) ...[
              const Text('Cuenta de Depósito', style: AppStyles.sectionTitle),
              const SizedBox(height: 14),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Row(children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: const BoxDecoration(
                          color: AppColors.navyLight, shape: BoxShape.circle),
                      child: const Icon(Icons.account_balance,
                          color: AppColors.primaryNavy, size: 28),
                    ),
                    const SizedBox(width: 14),
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text('Cuenta registrada', style: AppStyles.labelSmall),
                      Text(user!.cuentaTransferencia!,
                          style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.bold,
                              color: AppColors.textDark)),
                    ]),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                          color: AppColors.successLight,
                          borderRadius: BorderRadius.circular(20)),
                      child: const Text('Registrada',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.success,
                              fontWeight: FontWeight.bold)),
                    ),
                  ]),
                ),
              ),
              const SizedBox(height: 28),
            ],

            // ── Datos de pensión ────────────────────────────────────
            if (user?.pensionNumero != null || user?.codigoPension != null) ...[
              const Text('Datos de Pensión', style: AppStyles.sectionTitle),
              const SizedBox(height: 14),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: Column(children: [
                    if (user?.pensionNumero != null)
                      _InfoRow(
                        icon: Icons.confirmation_number,
                        label: 'Número de Pensión',
                        value: user!.pensionNumero!,
                      ),
                    if (user?.pensionNumero != null &&
                        user?.codigoPension != null)
                      const Divider(height: 1),
                    if (user?.codigoPension != null)
                      _InfoRow(
                        icon: Icons.qr_code,
                        label: 'Código de Pensión',
                        value: user!.codigoPension!,
                      ),
                  ]),
                ),
              ),
              const SizedBox(height: 28),
            ],

            // ── Historial — próximamente ────────────────────────────
            const Text('Historial de Pagos', style: AppStyles.sectionTitle),
            const SizedBox(height: 14),

            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.grey100),
              ),
              child: Column(children: [
                const Icon(Icons.history, size: 52, color: AppColors.grey200),
                const SizedBox(height: 14),
                const Text(
                  'Historial de pagos',
                  style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textDark),
                ),
                const SizedBox(height: 8),
                Text(
                  'Esta función estará disponible próximamente. '
                  'Para consultas llame al (809) 682-8266.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 15, color: AppColors.grey600),
                ),
              ]),
            ),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String label, value;
  const _InfoRow({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        child: Row(children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
                color: AppColors.navyLight,
                borderRadius: BorderRadius.circular(8)),
            child: Icon(icon, color: AppColors.primaryNavy, size: 22),
          ),
          const SizedBox(width: 14),
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: AppStyles.labelSmall),
            const SizedBox(height: 2),
            Text(value,
                style: const TextStyle(
                    fontSize: 17,
                    color: AppColors.textDark,
                    fontWeight: FontWeight.w500)),
          ]),
        ]),
      );
}