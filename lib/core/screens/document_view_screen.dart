import 'package:flutter/material.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';

class DocumentViewScreen extends StatelessWidget {
  final String title;
  final String content;

  const DocumentViewScreen({
    Key? key, 
    required this.title, 
    required this.content
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: Text(title, style: AppStyles.screenTitle),
        iconTheme: const IconThemeData(color: Colors.white),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.05),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Text(
            content,
            style: const TextStyle(
              fontSize: 16,
              height: 1.6,
              color: AppColors.primaryNavy,
            ),
          ),
        ),
      ),
    );
  }
}