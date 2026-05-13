import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/services/api_client.dart';

class TelemedicineFormScreen extends ConsumerStatefulWidget {
  const TelemedicineFormScreen({Key? key}) : super(key: key);
  @override
  ConsumerState<TelemedicineFormScreen> createState() => _TelemedicineFormScreenState();
}

class _TelemedicineFormScreenState extends ConsumerState<TelemedicineFormScreen> {
  final _descripcionController = TextEditingController();
  String    _tipoConsulta = 'Videollamada';
  DateTime? _fechaDeseada;
  bool      _isSubmitting = false;

  final List<Map<String, dynamic>> _tipos = [
    {'valor': 'Videollamada',        'icono': Icons.videocam,      'color': AppColors.primaryNavy},
    {'valor': 'Llamada telefónica',  'icono': Icons.phone,         'color': AppColors.success},
    {'valor': 'Consulta presencial', 'icono': Icons.local_hospital, 'color': AppColors.warning},
  ];

  Future<void> _seleccionarFecha() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 1)),
      firstDate:   DateTime.now(),
      lastDate:    DateTime.now().add(const Duration(days: 60)),
      builder: (context, child) => Theme(
        data: Theme.of(context).copyWith(
          colorScheme: const ColorScheme.light(
            primary: AppColors.primaryNavy,
            onPrimary: Colors.white,
            onSurface: AppColors.textDark,
          ),
        ),
        child: child!,
      ),
    );
    if (picked != null) setState(() => _fechaDeseada = picked);
  }

  Future<void> _enviarConsulta() async {
    if (_descripcionController.text.trim().length < 5) {
      _snack('Describa brevemente sus síntomas o motivo.', AppColors.accentRed);
      return;
    }
    if (_fechaDeseada == null) {
      _snack('Seleccione una fecha sugerida.', AppColors.accentRed);
      return;
    }

    setState(() => _isSubmitting = true);

    try {
      // Llamada real al backend
      await ApiClient.instance.post('/telemedicina', {
        'tipoConsulta': _tipoConsulta,
        'descripcion':  _descripcionController.text.trim(),
        'fechaDeseada': _fechaDeseada!.toIso8601String().split('T')[0], // YYYY-MM-DD
      });

      if (!mounted) return;
      setState(() => _isSubmitting = false);

      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (_) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Column(children: const [
            Icon(Icons.check_circle, color: AppColors.success, size: 56),
            SizedBox(height: 10),
            Text('¡Solicitud Enviada!',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold,
                color: AppColors.primaryNavy)),
          ]),
          content: const Text(
            'Su solicitud fue recibida. Un especialista le contactará para confirmar la fecha y hora.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 17, height: 1.4)),
          actionsAlignment: MainAxisAlignment.center,
          actions: [
            SizedBox(width: double.infinity, height: 52,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  Navigator.pop(context);
                },
                child: const Text('Entendido', style: TextStyle(fontSize: 18)))),
          ],
        ),
      );
    } on ApiException catch (e) {
      setState(() => _isSubmitting = false);
      _snack(e.userMessage, AppColors.accentRed);
    } catch (_) {
      setState(() => _isSubmitting = false);
      _snack('No se pudo enviar. Verifique su conexión.', AppColors.accentRed);
    }
  }

  void _snack(String msg, Color color) => ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(msg, style: const TextStyle(fontSize: 16)),
      backgroundColor: color, behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))));

  @override
  void dispose() { _descripcionController.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Cita Médica / Telemedicina', style: AppStyles.screenTitle),
      ),
      body: SafeArea(child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [

          // ── Modalidad ────────────────────────────────────────────
          const Text('Modalidad de consulta', style: AppStyles.sectionTitle),
          const SizedBox(height: 12),
          ...List.generate(_tipos.length, (i) {
            final t = _tipos[i];
            final selected = _tipoConsulta == t['valor'];
            return GestureDetector(
              onTap: () => setState(() => _tipoConsulta = t['valor']),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: selected ? AppColors.navyLight : AppColors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: selected ? AppColors.primaryNavy : AppColors.grey200,
                    width: selected ? 2 : 1)),
                child: Row(children: [
                  Container(padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: (t['color'] as Color).withOpacity(0.1),
                      shape: BoxShape.circle),
                    child: Icon(t['icono'] as IconData,
                      color: t['color'] as Color, size: 24)),
                  const SizedBox(width: 14),
                  Expanded(child: Text(t['valor'],
                    style: TextStyle(fontSize: 17,
                      fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                      color: selected ? AppColors.primaryNavy : AppColors.textDark))),
                  if (selected)
                    const Icon(Icons.check_circle, color: AppColors.primaryNavy, size: 22),
                ]),
              ),
            );
          }),

          const SizedBox(height: 24),

          // ── Fecha ────────────────────────────────────────────────
          const Text('Fecha sugerida', style: AppStyles.sectionTitle),
          const SizedBox(height: 12),
          InkWell(
            onTap: _seleccionarFecha,
            borderRadius: BorderRadius.circular(12),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
              decoration: BoxDecoration(
                color: AppColors.white, borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _fechaDeseada != null ? AppColors.primaryNavy : AppColors.grey200,
                  width: _fechaDeseada != null ? 2 : 1)),
              child: Row(children: [
                Icon(Icons.calendar_month,
                  color: _fechaDeseada != null ? AppColors.primaryNavy : AppColors.grey400),
                const SizedBox(width: 12),
                Expanded(child: Text(
                  _fechaDeseada == null
                    ? 'Toque para elegir fecha'
                    : '${_fechaDeseada!.day}/${_fechaDeseada!.month}/${_fechaDeseada!.year}',
                  style: TextStyle(fontSize: 17,
                    color: _fechaDeseada == null ? AppColors.grey400 : AppColors.textDark,
                    fontWeight: _fechaDeseada != null ? FontWeight.w600 : FontWeight.normal))),
                if (_fechaDeseada != null)
                  Icon(Icons.check_circle, color: AppColors.success, size: 20),
              ]),
            ),
          ),

          const SizedBox(height: 24),

          // ── Síntomas ─────────────────────────────────────────────
          const Text('Síntomas o motivo', style: AppStyles.sectionTitle),
          const SizedBox(height: 12),
          TextField(
            controller: _descripcionController,
            maxLines: 4,
            style: const TextStyle(fontSize: 17),
            decoration: AppStyles.inputDecoration(
              'Describa por qué requiere atención...',
              hint: 'Ej: Tengo dolor de cabeza constante desde hace 3 días.',
            ).copyWith(alignLabelWithHint: true),
          ),

          const SizedBox(height: 36),

          SizedBox(height: 62, child: ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.primaryNavy),
            onPressed: _isSubmitting ? null : _enviarConsulta,
            child: _isSubmitting
              ? const CircularProgressIndicator(color: Colors.white)
              : const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Icon(Icons.medical_services, size: 24),
                  SizedBox(width: 10),
                  Text('Solicitar Consulta', style: AppStyles.buttonText),
                ]),
          )),
        ]),
      )),
    );
  }
}