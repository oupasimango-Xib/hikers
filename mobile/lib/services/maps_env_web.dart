// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use
import 'dart:js' as js;

bool isGoogleMapsSdkAvailable() {
  try {
    final google = js.context['google'];
    if (google == null) return false;
    return js.JsObject.fromBrowserObject(google).hasProperty('maps');
  } catch (_) {
    return false;
  }
}
