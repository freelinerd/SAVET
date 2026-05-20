import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '/core/constants/api_endpoints.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  int _paso = 1;

  final _cedulaController = TextEditingController();
  final _codigoController = TextEditingController();
  final _pinController = TextEditingController();
  final _confirmarPinController = TextEditingController();

  Map<String, dynamic>? _perfil;
  String? _telefonoMascara;
  String? _mensaje;
  String? _error;
  String? _codigoPrueba;

  bool _cargando = false;
  bool _pinVisible = false;

  Future<Map<String, dynamic>> _post(
    String path,
    Map<String, dynamic> body,
  ) async {
    final res = await http
        .post(
          Uri.parse('${ApiEndpoints.baseUrl}$path'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 15));

    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<void> _validarCedula() async {
    final cedula = _cedulaController.text.trim();
    if (cedula.isEmpty) {
      setState(() => _error = 'Ingrese su numero de cedula.');
      return;
    }

    setState(() {
      _cargando = true;
      _error = null;
      _mensaje = null;
    });

    try {
      final res = await _post('/registro/validar', {'cedula': cedula});
      if (!mounted) return;

      if (res['ok'] == true) {
        final perfil = res['data']['perfil'] as Map<String, dynamic>;
        setState(() {
          _perfil = perfil;
          _telefonoMascara = perfil['telefonoMascara'] as String?;
          _paso = 2;
        });
      } else {
        setState(() => _error =
            res['message'] as String? ?? 'No pudimos validar su cedula.');
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _error =
          'No pudimos conectar. Revise su internet e intente otra vez.');
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _enviarCodigo() async {
    final cedula =
        _perfil?['cedula'] as String? ?? _cedulaController.text.trim();

    setState(() {
      _cargando = true;
      _error = null;
      _mensaje = null;
      _codigoPrueba = null;
    });

    try {
      final res = await _post('/registro/enviar-codigo', {'cedula': cedula});
      if (!mounted) return;

      if (res['ok'] == true) {
        final data = res['data'] as Map<String, dynamic>;
        setState(() {
          _telefonoMascara =
              data['telefonoMascara'] as String? ?? _telefonoMascara;
          _codigoPrueba = data['codigoPrueba'] as String?;
          _paso = 3;
          _mensaje = 'Codigo enviado al telefono $_telefonoMascara.';
        });
      } else {
        setState(() => _error =
            res['message'] as String? ?? 'No pudimos enviar el codigo.');
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'No pudimos enviar el codigo. Intente otra vez.');
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _crearCuenta() async {
    final codigo = _codigoController.text.trim();
    final pin = _pinController.text.trim();
    final confirmarPin = _confirmarPinController.text.trim();

    if (codigo.length != 6) {
      setState(() => _error = 'El codigo debe tener 6 digitos.');
      return;
    }
    if (pin.length != 4) {
      setState(() => _error = 'El PIN debe tener 4 digitos.');
      return;
    }
    if (pin != confirmarPin) {
      setState(() => _error = 'Los PIN no coinciden.');
      return;
    }

    setState(() {
      _cargando = true;
      _error = null;
    });

    try {
      final res = await _post('/registro/confirmar', {
        'cedula': _perfil?['cedula'] ?? _cedulaController.text.trim(),
        'codigo': codigo,
        'pin': pin,
        'confirmarPin': confirmarPin,
      });
      if (!mounted) return;

      if (res['ok'] == true) {
        setState(() {
          _paso = 4;
          _mensaje =
              res['message'] as String? ?? 'Cuenta creada correctamente.';
        });
      } else {
        setState(() => _error =
            res['message'] as String? ?? 'No pudimos crear la cuenta.');
      }
    } catch (_) {
      if (!mounted) return;
      setState(
          () => _error = 'No pudimos confirmar el codigo. Intente otra vez.');
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  void _volver() {
    if (_paso == 1) {
      Navigator.pop(context);
      return;
    }
    setState(() {
      _error = null;
      _mensaje = null;
      if (_paso == 3) {
        _codigoController.clear();
      }
      _paso -= 1;
    });
  }

  @override
  void dispose() {
    _cedulaController.dispose();
    _codigoController.dispose();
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
        title: const Text('Crear acceso', style: AppStyles.screenTitle),
        leading: _paso == 4
            ? const SizedBox.shrink()
            : BackButton(color: AppColors.white, onPressed: _volver),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            child: Column(
              key: ValueKey(_paso),
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _StepIndicator(paso: _paso),
                const SizedBox(height: 24),
                if (_paso == 1) _buildCedulaStep(),
                if (_paso == 2) _buildPerfilStep(),
                if (_paso == 3) _buildCodigoStep(),
                if (_paso == 4) _buildSuccessStep(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildCedulaStep() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const _StepHeader(
        icon: Icons.badge_outlined,
        title: 'Verificar membresia',
        subtitle: 'Escriba su cedula. Revisaremos si aparece en la Hermandad.',
      ),
      const SizedBox(height: 24),
      TextField(
        controller: _cedulaController,
        keyboardType: TextInputType.number,
        textInputAction: TextInputAction.done,
        style: const TextStyle(fontSize: 24, letterSpacing: 1.2),
        inputFormatters: [
          FilteringTextInputFormatter.digitsOnly,
          LengthLimitingTextInputFormatter(11),
          _CedulaFormatter(),
        ],
        onSubmitted: (_) => _validarCedula(),
        decoration: AppStyles.inputDecoration(
          'Cedula',
          icon: Icons.badge,
          hint: '000-0000000-0',
        ),
      ),
      _Messages(error: _error, message: _mensaje),
      const SizedBox(height: 24),
      _PrimaryButton(
        label: 'Verificar cedula',
        loading: _cargando,
        onPressed: _validarCedula,
      ),
    ]);
  }

  Widget _buildPerfilStep() {
    final telefonoDisponible = _perfil?['telefonoDisponible'] == true;

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const _StepHeader(
        icon: Icons.verified_user_outlined,
        title: 'Miembro encontrado',
        subtitle: 'Confirme que estos datos son suyos.',
      ),
      const SizedBox(height: 18),
      _ProfileCard(perfil: _perfil),
      const SizedBox(height: 18),
      if (telefonoDisponible)
        _NoticeBox(
          icon: Icons.sms_outlined,
          title: 'Telefono registrado',
          body: 'Enviaremos un codigo al numero $_telefonoMascara.',
          color: AppColors.primaryNavy,
          background: AppColors.navyLight,
        )
      else
        const _NoticeBox(
          icon: Icons.phone_disabled_outlined,
          title: 'Necesitamos actualizar su telefono',
          body:
              'No encontramos un telefono valido. Llame o visite la Hermandad para proteger su cuenta.',
          color: AppColors.accentRed,
          background: AppColors.redLight,
        ),
      _Messages(error: _error, message: _mensaje),
      const SizedBox(height: 24),
      _PrimaryButton(
        label: 'Enviar codigo',
        loading: _cargando,
        onPressed: telefonoDisponible ? _enviarCodigo : null,
      ),
      if (!telefonoDisponible) ...[
        const SizedBox(height: 14),
        const Text(
          '(809) 682-8266\nLunes a viernes, 8:00 a.m. a 4:00 p.m.',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 17,
            color: AppColors.primaryNavy,
            fontWeight: FontWeight.w700,
            height: 1.35,
          ),
        ),
      ],
    ]);
  }

  Widget _buildCodigoStep() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _StepHeader(
        icon: Icons.password_outlined,
        title: 'Codigo de seguridad',
        subtitle:
            'Escriba el codigo enviado a $_telefonoMascara y elija su PIN.',
      ),
      const SizedBox(height: 18),
      TextField(
        controller: _codigoController,
        keyboardType: TextInputType.number,
        textInputAction: TextInputAction.next,
        maxLength: 6,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 26, letterSpacing: 8),
        decoration: AppStyles.inputDecoration('Codigo SMS', icon: Icons.sms)
            .copyWith(counterText: ''),
      ),
      const SizedBox(height: 14),
      TextField(
        controller: _pinController,
        keyboardType: TextInputType.number,
        obscureText: !_pinVisible,
        maxLength: 4,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 24, letterSpacing: 8),
        decoration:
            AppStyles.inputDecoration('Nuevo PIN', icon: Icons.lock).copyWith(
          counterText: '',
          suffixIcon: IconButton(
            icon: Icon(
              _pinVisible ? Icons.visibility_off : Icons.visibility,
              size: 28,
              color: AppColors.grey600,
            ),
            onPressed: () => setState(() => _pinVisible = !_pinVisible),
          ),
        ),
      ),
      const SizedBox(height: 14),
      TextField(
        controller: _confirmarPinController,
        keyboardType: TextInputType.number,
        obscureText: true,
        maxLength: 4,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 24, letterSpacing: 8),
        onSubmitted: (_) => _crearCuenta(),
        decoration: AppStyles.inputDecoration(
          'Repetir PIN',
          icon: Icons.lock_outline,
        ).copyWith(counterText: ''),
      ),
      if (_codigoPrueba != null)
        _NoticeBox(
          icon: Icons.science_outlined,
          title: 'Modo de prueba',
          body: 'Codigo: $_codigoPrueba',
          color: AppColors.warning,
          background: AppColors.warningLight,
        ),
      _Messages(error: _error, message: _mensaje),
      const SizedBox(height: 24),
      _PrimaryButton(
        label: 'Crear mi cuenta',
        loading: _cargando,
        onPressed: _crearCuenta,
      ),
      const SizedBox(height: 12),
      TextButton(
        onPressed: _cargando ? null : _enviarCodigo,
        child: const Text(
          'Enviar otro codigo',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
      ),
    ]);
  }

  Widget _buildSuccessStep() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SizedBox(height: 24),
      const _StepHeader(
        icon: Icons.check_circle_outline,
        title: 'Cuenta lista',
        subtitle: 'Ya puede entrar con su cedula y el PIN que acaba de crear.',
      ),
      _Messages(error: _error, message: _mensaje),
      const SizedBox(height: 28),
      _PrimaryButton(
        label: 'Volver al inicio',
        loading: false,
        onPressed: () => Navigator.of(context).pop(),
      ),
    ]);
  }
}

class _PrimaryButton extends StatelessWidget {
  final String label;
  final bool loading;
  final VoidCallback? onPressed;

  const _PrimaryButton({
    required this.label,
    required this.loading,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 62,
      child: ElevatedButton(
        onPressed: loading ? null : onPressed,
        child: loading
            ? const CircularProgressIndicator(color: AppColors.white)
            : Text(label, style: AppStyles.buttonText),
      ),
    );
  }
}

class _StepHeader extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const _StepHeader({
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Container(
        width: 88,
        height: 88,
        decoration: BoxDecoration(
          color: AppColors.navyLight,
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.accentGold, width: 2.5),
        ),
        child: Icon(icon, size: 48, color: AppColors.primaryNavy),
      ),
      const SizedBox(height: 18),
      Text(
        title,
        textAlign: TextAlign.center,
        style: const TextStyle(
          fontSize: 24,
          fontWeight: FontWeight.bold,
          color: AppColors.primaryNavy,
        ),
      ),
      const SizedBox(height: 8),
      Text(
        subtitle,
        textAlign: TextAlign.center,
        style: const TextStyle(
          fontSize: 17,
          color: AppColors.grey600,
          height: 1.4,
        ),
      ),
    ]);
  }
}

class _ProfileCard extends StatelessWidget {
  final Map<String, dynamic>? perfil;

  const _ProfileCard({required this.perfil});

  @override
  Widget build(BuildContext context) {
    final nombre =
        '${perfil?['nombre'] ?? ''} ${perfil?['apellido'] ?? ''}'.trim();

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.primaryNavy,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.10),
            blurRadius: 8,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Row(children: [
          Icon(Icons.verified, color: AppColors.accentGold, size: 30),
          SizedBox(width: 10),
          Expanded(
            child: Text(
              'Registro de la Hermandad',
              style: TextStyle(
                color: AppColors.accentGold,
                fontSize: 15,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ]),
        const SizedBox(height: 16),
        Text(
          nombre.isEmpty ? 'Miembro verificado' : nombre,
          style: const TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.bold,
            color: AppColors.white,
          ),
        ),
        const SizedBox(height: 12),
        _ProfileLine(label: 'Cedula', value: perfil?['cedula'] as String?),
        _ProfileLine(
            label: 'No. afiliado', value: perfil?['noAfiliado'] as String?),
        _ProfileLine(
            label: 'Institucion', value: perfil?['institucion']?.toString()),
      ]),
    );
  }
}

class _ProfileLine extends StatelessWidget {
  final String label;
  final String? value;

  const _ProfileLine({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    if (value == null || value!.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(
          '$label: ',
          style: const TextStyle(fontSize: 14, color: Colors.white70),
        ),
        Expanded(
          child: Text(
            value!,
            style: const TextStyle(
              fontSize: 14,
              color: AppColors.white,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ]),
    );
  }
}

class _NoticeBox extends StatelessWidget {
  final IconData icon;
  final String title;
  final String body;
  final Color color;
  final Color background;

  const _NoticeBox({
    required this.icon,
    required this.title,
    required this.body,
    required this.color,
    required this.background,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, color: color, size: 28),
        const SizedBox(width: 12),
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(
              title,
              style: TextStyle(
                fontSize: 17,
                color: color,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              body,
              style: const TextStyle(
                fontSize: 16,
                color: AppColors.textDark,
                height: 1.35,
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}

class _Messages extends StatelessWidget {
  final String? error;
  final String? message;

  const _Messages({this.error, this.message});

  @override
  Widget build(BuildContext context) {
    final text = error ?? message;
    if (text == null) return const SizedBox.shrink();

    final isError = error != null;
    return Padding(
      padding: const EdgeInsets.only(top: 16),
      child: _NoticeBox(
        icon: isError ? Icons.error_outline : Icons.check_circle_outline,
        title: isError ? 'Revise esto' : 'Listo',
        body: text,
        color: isError ? AppColors.accentRed : AppColors.success,
        background: isError ? AppColors.redLight : AppColors.successLight,
      ),
    );
  }
}

class _StepIndicator extends StatelessWidget {
  final int paso;

  const _StepIndicator({required this.paso});

  @override
  Widget build(BuildContext context) {
    return Row(mainAxisAlignment: MainAxisAlignment.center, children: [
      _Dot(n: 1, active: paso >= 1),
      _Line(active: paso >= 2),
      _Dot(n: 2, active: paso >= 2),
      _Line(active: paso >= 3),
      _Dot(n: 3, active: paso >= 3),
      _Line(active: paso >= 4),
      _Dot(n: 4, active: paso >= 4),
    ]);
  }
}

class _Dot extends StatelessWidget {
  final int n;
  final bool active;

  const _Dot({required this.n, required this.active});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 34,
      height: 34,
      decoration: BoxDecoration(
        color: active ? AppColors.primaryNavy : AppColors.grey100,
        shape: BoxShape.circle,
        border: Border.all(
          color: active ? AppColors.accentGold : AppColors.grey200,
          width: 2,
        ),
      ),
      child: Center(
        child: Text(
          '$n',
          style: TextStyle(
            color: active ? AppColors.white : AppColors.grey400,
            fontWeight: FontWeight.bold,
            fontSize: 14,
          ),
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  final bool active;

  const _Line({required this.active});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 34,
      height: 2,
      color: active ? AppColors.primaryNavy : AppColors.grey200,
    );
  }
}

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

    final formatted = buf.toString();
    return nv.copyWith(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}
