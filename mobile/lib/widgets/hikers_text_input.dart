import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Text input that avoids placing hint/label children inside [InputDecorator],
/// preventing Flutter Web CanvasKit baseline assertions when fonts load.
class HikersTextInput extends StatelessWidget {
  final TextEditingController controller;
  final String hintText;
  final TextStyle style;
  final TextStyle hintStyle;
  final TextInputType keyboardType;
  final TextCapitalization textCapitalization;
  final int? maxLength;
  final bool enabled;
  final ValueChanged<String>? onChanged;
  final FocusNode? focusNode;
  final VoidCallback? onTap;

  const HikersTextInput({
    super.key,
    required this.controller,
    required this.hintText,
    this.style = const TextStyle(color: Colors.white, fontSize: 14),
    this.hintStyle = const TextStyle(color: Color(0xFF475569), fontSize: 13),
    this.keyboardType = TextInputType.text,
    this.textCapitalization = TextCapitalization.none,
    this.maxLength,
    this.enabled = true,
    this.onChanged,
    this.focusNode,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: controller,
      builder: (context, value, _) {
        return Stack(
          alignment: Alignment.centerLeft,
          children: [
            if (value.text.isEmpty)
              IgnorePointer(
                child: Text(
                  hintText,
                  overflow: TextOverflow.ellipsis,
                  style: hintStyle,
                ),
              ),
            TextField(
              controller: controller,
              focusNode: focusNode,
              enabled: enabled,
              keyboardType: keyboardType,
              textCapitalization: textCapitalization,
              inputFormatters:
                  maxLength != null ? [LengthLimitingTextInputFormatter(maxLength)] : null,
              style: style,
              decoration: const InputDecoration.collapsed(hintText: null),
              onChanged: onChanged,
              onTap: onTap,
            ),
          ],
        );
      },
    );
  }
}
