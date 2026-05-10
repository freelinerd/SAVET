import 'package:flutter/material.dart';
import 'app_colors.dart';
// import 'app_colors.dart'; // Descomenta esta línea en tu proyecto real

/* --- MOCK DE APPCOLORS PARA QUE EL CÓDIGO COMPILE --- 
class AppColors {
  static const Color primaryNavy = Color(0xFF0A192F);
  static const Color accentGold = Color(0xFFFFC107);
  static const Color accentRed = Color(0xFFD32F2F);
  static const Color success = Color(0xFF388E3C);
  static const Color background = Color(0xFFF5F5F5);
  static const Color white = Colors.white;
  static const Color textDark = Color(0xFF212121);
  static const Color grey600 = Color(0xFF757575);
  static const Color grey400 = Color(0xFFBDBDBD);
  static const Color grey200 = Color(0xFFEEEEEE);
}
------------------------------------------------------ */

class AppStyles {
  AppStyles._();

  // ── Fuentes — pensadas para adultos mayores ───────────────────
  static const double fontXS = 14;
  static const double fontSM = 16;
  static const double fontMD = 18;
  static const double fontLG = 20;
  static const double fontXL = 24;
  static const double fontXXL = 28;

  // ── Estilos de texto reutilizables ───────────────────────────
  static const TextStyle screenTitle = TextStyle(
    fontSize: fontXXL,
    fontWeight: FontWeight.bold,
    color: AppColors.white,
  );
  static const TextStyle sectionTitle = TextStyle(
    fontSize: fontXL,
    fontWeight: FontWeight.bold,
    color: AppColors.textDark,
  );
  static const TextStyle cardTitle = TextStyle(
    fontSize: fontXL,
    fontWeight: FontWeight.w700,
    color: AppColors.textDark,
  );
  static const TextStyle cardSubtitle = TextStyle(
    fontSize: fontMD,
    color: AppColors.grey600,
  );
  static const TextStyle bodyLarge = TextStyle(
    fontSize: fontLG,
    color: AppColors.textDark,
    height: 1.4,
  );
  static const TextStyle bodyMedium = TextStyle(
    fontSize: fontMD,
    color: AppColors.textDark,
    height: 1.4,
  );
  static const TextStyle labelSmall = TextStyle(
    fontSize: fontXS,
    fontWeight: FontWeight.w600,
    color: AppColors.grey600,
    letterSpacing: 0.5,
  );
  static const TextStyle buttonText = TextStyle(
    fontSize: fontXL,
    fontWeight: FontWeight.bold,
    color: AppColors.white,
  );

  // ── Decoraciones de inputs ────────────────────────────────────
  static InputDecoration inputDecoration(String label,
      {IconData? icon, String? hint}) {
    return InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(fontSize: fontMD, color: AppColors.grey600),
      hintText: hint,
      hintStyle: const TextStyle(fontSize: fontMD, color: AppColors.grey400),
      prefixIcon:
          icon != null ? Icon(icon, size: 28, color: AppColors.grey600) : null,
      filled: true,
      fillColor: AppColors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.primaryNavy, width: 2),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        // Agregado const aquí para mejorar rendimiento y evitar advertencias
        borderSide: const BorderSide(color: AppColors.grey200),
      ),
    );
  }

  // ── Decoración de AppBar ──────────────────────────────────────
  static AppBarTheme get appBarTheme => const AppBarTheme(
        backgroundColor: AppColors.primaryNavy,
        foregroundColor: AppColors.white,
        centerTitle: true,
        elevation: 0,
        titleTextStyle: screenTitle,
      );
}

/// ThemeData centralizado — úsalo en main.dart
ThemeData buildAppTheme() {
  return ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.primaryNavy,
      primary: AppColors.primaryNavy,
      secondary: AppColors.accentGold,
      error: AppColors.accentRed,
      surface: AppColors.white,
    ),
    scaffoldBackgroundColor: AppColors.background,
    appBarTheme: AppStyles.appBarTheme,

    // Mapeo ampliado del TextTheme para que todo el framework lo aproveche
    textTheme: const TextTheme(
      headlineLarge: AppStyles.screenTitle,
      titleLarge: AppStyles.sectionTitle,
      titleMedium: AppStyles.cardTitle,
      bodyLarge: AppStyles.bodyLarge,
      bodyMedium: AppStyles.bodyMedium,
      labelSmall: AppStyles.labelSmall,
    ),

    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.primaryNavy,
        foregroundColor: AppColors.white,
        minimumSize: const Size(
            double.infinity, 60), // ¡Excelente tamaño para accesibilidad!
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: AppStyles.buttonText,
      ),
    ),

    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: AppColors.success,
      foregroundColor: AppColors.white,
    ),

    cardTheme: CardThemeData(
      // <--- Solo agregas "Data" aquí
      elevation: 3,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      color: AppColors.white,
    ),
  );
}
