import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';

class TelemedicineFormScreen extends ConsumerStatefulWidget {
  const TelemedicineFormScreen({Key? key}) : super(key: key);

  @override
  ConsumerState<TelemedicineFormScreen> createState() => _TelemedicineFormScreenState();
}

class _TelemedicineFormScreenState extends ConsumerState<TelemedicineFormScreen> {
  final _descripcionController = TextEditingController();
  String _tipoConsulta = 'Videollamada'; // Valor por defecto
  DateTime? _fechaDeseada;
  bool _isSubmitting = false;

  final List<String> _tiposConsulta = [
    'Videollamada',
    'Llamada telefónica',
    'Consulta presencial',
  ];

  Future<void> _seleccionarFecha() async {
    final DateTime? picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 1)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 60)),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: const ColorScheme.light(
              primary: AppColors.primaryNavy,
              onPrimary: Colors.white,
              onSurface: AppColors.textDark,
            ),
          ),
          child: child!,
        );
      },
    );
    if (picked != null && picked != _fechaDeseada) {
      setState(() => _fechaDeseada = picked);
    }
  }

  Future<void> _enviarConsulta() async {
    if (_descripcionController.text.trim().length < 5) {
      _snack('Por favor, describa brevemente sus síntomas o motivo.', AppColors.accentRed);
      return;
    }
    if (_fechaDeseada == null) {
      _snack('Debe seleccionar una fecha sugerida.', AppColors.accentRed);
      return;
    }

    setState(() => _isSubmitting = true);

    try {
      // TODO: Usar tu provider para enviar al backend (POST /api/telemedicina/consultas)
      /*
      final payload = {
        "tipoConsulta": _tipoConsulta,
        "descripcion": _descripcionController.text,
        "fechaDeseada": _fechaDeseada!.toIso8601String()
      };
      await ApiClient.instance.post('/telemedicina/consultas', payload);
      */
      
      await Future.delayed(const Duration(seconds: 2)); // Simulación temporal

      if (!mounted) return;
      setState(() => _isSubmitting = false);
      
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (_) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: const Icon(Icons.check_circle, color: AppColors.success, size: 52),
          content: const Text(
            'Su solicitud de cita médica ha sido registrada. Un especialista le contactará para confirmar la hora.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 18, height: 1.4)),
          actions: [
            SizedBox(
              width: double.infinity, height: 50,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  Navigator.pop(context); // Volver al Home
                },
                child: const Text('Entendido', style: TextStyle(fontSize: 18)),
              ),
            ),
          ],
        ),
      );
    } catch (e) {
      setState(() => _isSubmitting = false);
      _snack('Error al procesar: $e', AppColors.accentRed);
    }
  }

  void _snack(String msg, Color color) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg), backgroundColor: color, behavior: SnackBarBehavior.floating,
    ));
  }

  @override
  void dispose() {
    _descripcionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy, // Color corporativo consistente
        title: const Text('Cita Médica / Telemedicina', style: AppStyles.screenTitle),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Modalidad de consulta', style: AppStyles.sectionTitle),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.grey200),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _tipoConsulta,
                    isExpanded: true,
                    icon: const Icon(Icons.keyboard_arrow_down, color: AppColors.primaryNavy),
                    items: _tiposConsulta.map((String value) {
                      return DropdownMenuItem<String>(
                        value: value,
                        child: Text(value, style: const TextStyle(fontSize: 16)),
                      );
                    }).toList(),
                    onChanged: (val) => setState(() => _tipoConsulta = val!),
                  ),
                ),
              ),

              const SizedBox(height: 24),
              const Text('Fecha sugerida', style: AppStyles.sectionTitle),
              const SizedBox(height: 12),
              InkWell(
                onTap: _seleccionarFecha,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.grey200),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _fechaDeseada == null 
                          ? 'Toque para elegir fecha' 
                          : '${_fechaDeseada!.day}/${_fechaDeseada!.month}/${_fechaDeseada!.year}',
                        style: TextStyle(
                          fontSize: 16, 
                          color: _fechaDeseada == null ? AppColors.grey400 : AppColors.textDark
                        ),
                      ),
                      const Icon(Icons.calendar_month, color: AppColors.primaryNavy),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 24),
              const Text('Síntomas o motivo', style: AppStyles.sectionTitle),
              const SizedBox(height: 12),
              TextField(
                controller: _descripcionController,
                maxLines: 4,
                decoration: AppStyles.inputDecoration(
                  'Describa por qué requiere atención...',
                  hint: 'Ej: Tengo dolor de cabeza constante desde hace 3 días.',
                ).copyWith(alignLabelWithHint: true),
              ),

              const SizedBox(height: 40),
              SizedBox(
                height: 60,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.primaryNavy),
                  onPressed: _isSubmitting ? null : _enviarConsulta,
                  child: _isSubmitting
                      ? const CircularProgressIndicator(color: Colors.white)
                      : const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.medical_services),
                            SizedBox(width: 10),
                            Text('Solicitar Consulta', style: AppStyles.buttonText),
                          ],
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}