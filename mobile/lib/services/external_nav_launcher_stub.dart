import 'package:flutter/services.dart';

Future<bool> launchExternalNavigationUrl(String url) async {
  try {
    await Clipboard.setData(ClipboardData(text: url));
  } catch (_) {}
  return false;
}
