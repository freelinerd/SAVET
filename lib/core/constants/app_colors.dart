import 'package:flutter/material.dart';

/// Paleta oficial extraída del escudo de la Hermandad
/// Azul marino + Rojo bandera + Dorado del sello
class AppColors {
  AppColors._();

  // ── Colores primarios del escudo ─────────────────────────────
  static const Color primaryNavy  = Color(0xFF0B2C6E); // Azul marino dominicano
  static const Color accentRed    = Color(0xFFC8102E); // Rojo bandera
  static const Color accentGold   = Color(0xFFE8B800); // Dorado del sello
  static const Color background   = Color(0xFFF5F7FA); // Fondo neutro
  static const Color textDark     = Color(0xFF1A1A2E); // Texto principal

  // ── Variantes del azul marino ────────────────────────────────
  static const Color navyLight    = Color(0xFFE8EDF8); // Fondos de tarjetas
  static const Color navyMid      = Color(0xFF1A4A9A); // Hover / estados activos
  static const Color navyDark     = Color(0xFF061D4A); // Pressed / sombras

  // ── Variantes del dorado ─────────────────────────────────────
  static const Color goldLight    = Color(0xFFFFF8D6); // Fondo de badges dorados
  static const Color goldDark     = Color(0xFFB8900A); // Texto sobre fondo dorado

  // ── Variantes del rojo ───────────────────────────────────────
  static const Color redLight     = Color(0xFFFFE8EC); // Fondo de alertas
  static const Color redDark      = Color(0xFF8B0A1E); // Texto sobre fondo rojo

  // ── Estados del sistema ──────────────────────────────────────
  static const Color success      = Color(0xFF0F7B3C);
  static const Color successLight = Color(0xFFE6F7EE);
  static const Color warning      = Color(0xFFF57C00);
  static const Color warningLight = Color(0xFFFFF3E0);
  static const Color error        = Color(0xFFC8102E); // = accentRed
  static const Color errorLight   = Color(0xFFFFE8EC); // = redLight

  // ── Neutros ──────────────────────────────────────────────────
  static const Color white        = Color(0xFFFFFFFF);
  static const Color grey50       = Color(0xFFF5F7FA);
  static const Color grey100      = Color(0xFFE8EAED);
  static const Color grey200      = Color(0xFFD2D5DB);
  static const Color grey400      = Color(0xFF9AA0A6);
  static const Color grey600      = Color(0xFF5F6368);
  static const Color grey800      = Color(0xFF3C4043);

  static const Color successful = Color(0xFF4CAF50);      // Verde principal
  static const Color successLights = Color(0xFFE8F5E9); // Verde muy clarito para el fondo
}