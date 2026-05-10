import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/constants/api_endpoints.dart';

/// Pantalla de registro de primer acceso.
/// Flujo de 3 pasos:
///   1. Ingresar cédula → backend valida contra Cooperativa.Socio
///   2. Ver perfil precargado → elegir PIN
///   3. Confirmación — solicitud enviada, esperando aprobación
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({Key? key}) : super(key: key);
  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  int _paso = 1; // 1 = cédula, 2 = confirmar + PIN, 3 = éxito/pendiente

  // Paso 1
  final _cedulaController = TextEditingController();
  bool  _validando  = false;
  String? _errorCedula;

  // Datos del perfil precargado desde la Hermandad
  Map<String, dynamic>? _perfil;

  // Paso 2
  final _pinController        = TextEditingController();
  final _confirmarPinController = TextEditingController();
  bool  _enviando   = false;
  bool  _pinVisible = false;
  String? _errorPin;

  // Paso 3
  String? _mensajeExito;
  bool    _fueRechazado = false;
  String? _motivoRechazo;

  // ── API helpers ─────────────────────────────────────────────────
  Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final res = await http.post(
      Uri.parse('${ApiEndpoints.baseUrl}$path'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    ).timeout(const Duration(seconds: 12));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  // ── Paso 1: Validar cédula ───────────────────────────────────────
  Future<void> _validarCedula() async {
    final cedula = _cedulaController.text.trim();
    if (cedula.isEmpty) {
      setState(() => _errorCedula = 'Ingrese su número de cédula');
      return;
    }
    setState(() { _validando = true; _errorCedula = null; });

    try {
      final res = await _post('/registro/validar', {'cedula': cedula});
      if (res['ok'] == true) {
        final perfil = res['data']['perfil'] as Map<String, dynamic>;
        setState(() {
          _perfil           = perfil;
          _fueRechazado     = perfil['fueRechazado'] == true;
          _motivoRechazo    = perfil['motivoRechazo'] as String?;
          _paso             = 2;
        });
      } else {
        setState(() => _errorCedula = res['message'] as String? ?? 'Error desconocido');
      }
    } catch (_) {
      setState(() => _errorCedula = 'No se pudo conectar. Verifique su conexión.');
    } finally {
      setState(() => _validando = false);
    }
  }

  // ── Paso 2: Enviar solicitud ─────────────────────────────────────
  Future<void> _enviarSolicitud() async {
    final pin         = _pinController.text;
    final confirmar   = _confirmarPinController.text;

    if (pin.length != 4) {
      setState(() => _errorPin = 'El PIN debe tener exactamente 4 dígitos');
      return;
    }
    if (pin != confirmar) {
      setState(() => _errorPin = 'Los PINs no coinciden');
      return;
    }

    setState(() { _enviando = true; _errorPin = null; });

    try {
      final res = await _post('/registro/solicitar', {
        'cedula':      _cedulaController.text.trim(),
        'pin':         pin,
        'confirmarPin': confirmar,
      });

      if (res['ok'] == true) {
        setState(() {
          _mensajeExito = res['data']['mensaje'] as String?;
          _paso = 3;
        });
      } else {
        setState(() => _errorPin = res['message'] as String? ?? 'Error al enviar');
      }
    } catch (_) {
      setState(() => _errorPin = 'No se pudo conectar. Intente de nuevo.');
    } finally {
      setState(() => _enviando = false);
    }
  }

  @override
  void dispose() {
    _cedulaController.dispose();
    _pinController.dispose();
    _confirmarPinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Primer Acceso', style: AppStyles.screenTitle),
        leading: _paso == 3
            ? const SizedBox.shrink()
            : BackButton(
                color: AppColors.white,
                onPressed: () {
                  if (_paso == 2) {
                    setState(() { _paso = 1; _perfil = null; _errorPin = null; });
                  } else {
                    Navigator.pop(context);
                  }
                },
              ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 300),
            child: _paso == 1 ? _buildPaso1()
                 : _paso == 2 ? _buildPaso2()
                 :               _buildPaso3(),
          ),
        ),
      ),
    );
  }

  // ── UI Paso 1: Ingresar cédula ───────────────────────────────────
  Widget _buildPaso1() {
    return Column(key: const ValueKey(1),
      crossAxisAlignment: CrossAxisAlignment.stretch, children: [

      _StepIndicator(paso: 1),
      const SizedBox(height: 28),

      // Ícono
      Center(child: Container(
        width: 88, height: 88,
        decoration: BoxDecoration(
          color: AppColors.navyLight, shape: BoxShape.circle,
          border: Border.all(color: AppColors.accentGold, width: 2.5)),
        child: const Icon(Icons.badge_outlined, size: 48, color: AppColors.primaryNavy))),
      const SizedBox(height: 20),

      const Text('Verificación de Membresía',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
      const SizedBox(height: 8),
      Text('Ingrese su número de cédula para verificar su membresía en la Hermandad.',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 16, color: AppColors.grey600, height: 1.4)),
      const SizedBox(height: 32),

      TextField(
        controller: _cedulaController,
        keyboardType: TextInputType.number,
        style: const TextStyle(fontSize: 22, letterSpacing: 1.2),
        inputFormatters: [
          FilteringTextInputFormatter.digitsOnly,
          LengthLimitingTextInputFormatter(11),
          _CedulaFormatter(),
        ],
        onSubmitted: (_) => _validarCedula(),
        decoration: AppStyles.inputDecoration('Número de Cédula',
          icon: Icons.badge, hint: '000-0000000-0'),
      ),

      if (_errorCedula != null) ...[
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.redLight, borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.accentRed.withOpacity(0.4))),
          child: Row(children: [
            const Icon(Icons.error_outline, color: AppColors.accentRed, size: 22),
            const SizedBox(width: 10),
            Expanded(child: Text(_errorCedula!,
              style: const TextStyle(fontSize: 15, color: AppColors.accentRed, height: 1.4))),
          ])),
      ],

      const SizedBox(height: 28),

      SizedBox(height: 62, child: ElevatedButton(
        onPressed: _validando ? null : _validarCedula,
        child: _validando
          ? const CircularProgressIndicator(color: AppColors.white)
          : const Text('Verificar Membresía', style: AppStyles.buttonText))),
    ]);
  }

  // ── UI Paso 2: Confirmar perfil + elegir PIN ─────────────────────
  Widget _buildPaso2() {
    return Column(key: const ValueKey(2),
      crossAxisAlignment: CrossAxisAlignment.stretch, children: [

      _StepIndicator(paso: 2),
      const SizedBox(height: 24),

      // Alerta si fue rechazado antes
      if (_fueRechazado && _motivoRechazo != null) ...[
        Container(
          padding: const EdgeInsets.all(14),
          margin: const EdgeInsets.only(bottom: 16),
          decoration: BoxDecoration(
            color: AppColors.warningLight, borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.warning.withOpacity(0.5))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Row(children: [
              Icon(Icons.warning_amber, color: AppColors.warning, size: 20),
              SizedBox(width: 8),
              Text('Solicitud anterior rechazada',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.warning)),
            ]),
            const SizedBox(height: 6),
            Text('Motivo: ${_motivoRechazo!}',
              style: const TextStyle(fontSize: 14, color: AppColors.textDark, height: 1.4)),
            const SizedBox(height: 4),
            const Text('Puede enviar una nueva solicitud.',
              style: TextStyle(fontSize: 13, color: AppColors.grey600)),
          ])),
      ],

      // Tarjeta del perfil precargado
      Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppColors.primaryNavy, borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.1), blurRadius: 8, offset: const Offset(0, 4))]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.accentGold.withOpacity(0.2), shape: BoxShape.circle),
              child: const Icon(Icons.verified_user, color: AppColors.accentGold, size: 26)),
            const SizedBox(width: 12),
            const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Miembro verificado', style: TextStyle(fontSize: 13, color: AppColors.accentGold)),
              Text('Datos de la Hermandad', style: TextStyle(fontSize: 11, color: Colors.white54)),
            ])),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(color: AppColors.successLight, borderRadius: BorderRadius.circular(20)),
              child: const Text('✓ Activo', style: TextStyle(fontSize: 12, color: AppColors.success, fontWeight: FontWeight.bold))),
          ]),
          const SizedBox(height: 16),
          const Divider(color: Colors.white24, height: 1),
          const SizedBox(height: 16),
          if (_perfil?['rango'] != null)
            Text(_perfil!['rango'], style: const TextStyle(fontSize: 14, color: AppColors.accentGold, fontWeight: FontWeight.bold)),
          Text('${_perfil?['nombre'] ?? ''} ${_perfil?['apellido'] ?? ''}',
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.white)),
          const SizedBox(height: 12),
          _PerfilRow(label: 'Cédula',      value: _perfil?['cedula']      ?? ''),
          if (_perfil?['noAfiliado'] != null)
            _PerfilRow(label: 'No. Afiliado', value: _perfil!['noAfiliado']),
          if (_perfil?['institucion'] != null)
            _PerfilRow(label: 'Institución',  value: _perfil!['institucion']),
        ])),

      const SizedBox(height: 24),

      const Text('Elija su PIN de acceso',
        style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
      const SizedBox(height: 6),
      Text('Este PIN de 4 dígitos es su contraseña para entrar a la app.',
        style: TextStyle(fontSize: 14, color: AppColors.grey600)),
      const SizedBox(height: 16),

      // PIN
      TextField(
        controller: _pinController,
        keyboardType: TextInputType.number,
        obscureText: !_pinVisible,
        maxLength: 4,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 24, letterSpacing: 10),
        decoration: AppStyles.inputDecoration('PIN (4 dígitos)', icon: Icons.lock).copyWith(
          counterText: '',
          suffixIcon: IconButton(
            icon: Icon(_pinVisible ? Icons.visibility_off : Icons.visibility,
              size: 26, color: AppColors.grey600),
            onPressed: () => setState(() => _pinVisible = !_pinVisible))),
      ),
      const SizedBox(height: 14),

      // Confirmar PIN
      TextField(
        controller: _confirmarPinController,
        keyboardType: TextInputType.number,
        obscureText: true,
        maxLength: 4,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 24, letterSpacing: 10),
        onSubmitted: (_) => _enviarSolicitud(),
        decoration: AppStyles.inputDecoration('Confirmar PIN', icon: Icons.lock_outline)
          .copyWith(counterText: ''),
      ),

      if (_errorPin != null) ...[
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: AppColors.redLight, borderRadius: BorderRadius.circular(10)),
          child: Row(children: [
            const Icon(Icons.error_outline, color: AppColors.accentRed, size: 22),
            const SizedBox(width: 10),
            Expanded(child: Text(_errorPin!,
              style: const TextStyle(fontSize: 15, color: AppColors.accentRed))),
          ])),
      ],

      const SizedBox(height: 28),

      SizedBox(height: 62, child: ElevatedButton(
        onPressed: _enviando ? null : _enviarSolicitud,
        style: ElevatedButton.styleFrom(backgroundColor: AppColors.success),
        child: _enviando
          ? const CircularProgressIndicator(color: AppColors.white)
          : const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(Icons.send_rounded, size: 22),
              SizedBox(width: 10),
              Text('Enviar Solicitud de Registro', style: AppStyles.buttonText),
            ]))),
    ]);
  }

  // ── UI Paso 3: Confirmación ──────────────────────────────────────
  Widget _buildPaso3() {
    return Column(key: const ValueKey(3),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
      const SizedBox(height: 40),

      // Ícono de éxito
      Center(child: Container(
        width: 100, height: 100,
        decoration: const BoxDecoration(color: AppColors.successLight, shape: BoxShape.circle),
        child: const Icon(Icons.check_circle_outline, size: 60, color: AppColors.success))),
      const SizedBox(height: 24),

      const Text('¡Solicitud Enviada!',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
      const SizedBox(height: 16),

      Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppColors.navyLight, borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.primaryNavy.withOpacity(0.2))),
        child: Column(children: [
          const Icon(Icons.hourglass_top, size: 36, color: AppColors.primaryNavy),
          const SizedBox(height: 12),
          const Text('En revisión',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
          const SizedBox(height: 8),
          Text(
            'Un representante de la Hermandad revisará su solicitud. '
            'Una vez aprobada, podrá iniciar sesión con su cédula y el PIN que eligió.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, color: AppColors.grey600, height: 1.5)),
        ])),

      const SizedBox(height: 20),

      // Info de contacto
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.white, borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.grey100)),
        child: Column(children: [
          const Text('¿Tiene preguntas?',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppColors.textDark)),
          const SizedBox(height: 8),
          Text('📞 (809) 682-8266',
            style: TextStyle(fontSize: 16, color: AppColors.primaryNavy, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text('Lunes a viernes · 8:00 a.m. – 4:00 p.m.',
            style: TextStyle(fontSize: 13, color: AppColors.grey600)),
        ])),

      const SizedBox(height: 32),

      SizedBox(height: 58, child: OutlinedButton(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.primaryNavy,
          side: const BorderSide(color: AppColors.primaryNavy, width: 2),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('Volver al inicio',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)))),
    ]);
  }
}

// ── Indicador de pasos ─────────────────────────────────────────────
class _StepIndicator extends StatelessWidget {
  final int paso;
  const _StepIndicator({required this.paso});

  @override
  Widget build(BuildContext context) {
    return Row(mainAxisAlignment: MainAxisAlignment.center, children: [
      _Dot(n: 1, active: paso >= 1, label: 'Verificar'),
      _Line(active: paso >= 2),
      _Dot(n: 2, active: paso >= 2, label: 'Confirmar'),
      _Line(active: paso >= 3),
      _Dot(n: 3, active: paso >= 3, label: 'Listo'),
    ]);
  }
}

class _Dot extends StatelessWidget {
  final int n; final bool active; final String label;
  const _Dot({required this.n, required this.active, required this.label});
  @override
  Widget build(BuildContext context) => Column(children: [
    Container(width: 32, height: 32,
      decoration: BoxDecoration(
        color: active ? AppColors.primaryNavy : AppColors.grey100,
        shape: BoxShape.circle,
        border: Border.all(color: active ? AppColors.accentGold : AppColors.grey200, width: 2)),
      child: Center(child: Text('$n',
        style: TextStyle(color: active ? AppColors.white : AppColors.grey400,
          fontWeight: FontWeight.bold, fontSize: 14)))),
    const SizedBox(height: 4),
    Text(label, style: TextStyle(fontSize: 11,
      color: active ? AppColors.primaryNavy : AppColors.grey400,
      fontWeight: active ? FontWeight.w600 : FontWeight.normal)),
  ]);
}

class _Line extends StatelessWidget {
  final bool active;
  const _Line({required this.active});
  @override
  Widget build(BuildContext context) => Container(
    width: 48, height: 2, margin: const EdgeInsets.only(bottom: 20),
    color: active ? AppColors.primaryNavy : AppColors.grey200);
}

class _PerfilRow extends StatelessWidget {
  final String label, value;
  const _PerfilRow({required this.label, required this.value});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Row(children: [
      Text('$label: ', style: const TextStyle(fontSize: 13, color: Colors.white54)),
      Expanded(child: Text(value, style: const TextStyle(fontSize: 13, color: AppColors.white, fontWeight: FontWeight.w500))),
    ]));
}

// Formateador de cédula
class _CedulaFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue nv) {
    final text = nv.text;
    if (nv.selection.baseOffset == 0) return nv;
    final buf = StringBuffer();
    for (int i = 0; i < text.length; i++) {
      buf.write(text[i]);
      final n = i + 1;
      if ((n == 3 || n == 10) && n != text.length) buf.write('-');
    }
    final s = buf.toString();
    return nv.copyWith(text: s, selection: TextSelection.collapsed(offset: s.length));
  }
}
