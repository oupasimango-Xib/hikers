import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

const String _googleMapsKeyDefine = String.fromEnvironment('GOOGLE_MAPS_API_KEY');

bool isGoogleMapsSdkAvailable() {
  if (const bool.fromEnvironment('FLUTTER_TEST') ||
      WidgetsBinding.instance.runtimeType.toString().contains('Test')) {
    return false;
  }
  return !kIsWeb && _googleMapsKeyDefine.isNotEmpty;
}
