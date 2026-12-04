// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use
import 'dart:async';
import 'dart:convert';
import 'dart:html' as html;
import 'dart:typed_data';

String buildVerifiedSnapshotDataUrl({required String kind}) {
  final canvas = html.CanvasElement(width: 160, height: 160);
  final ctx = canvas.context2D;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 160, 160);

  final accent = kind == 'id'
      ? '#10B981'
      : kind == 'vehicle'
          ? '#3B82F6'
          : '#F59E0B';

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 136, 136);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(20, 20, 120, 120);

  if (kind == 'selfie') {
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(80, 62, 22, 0, 6.28318);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(80, 126, 36, 3.14159, 6.28318);
    ctx.fill();
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(30, 38, 100, 14);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(30, 66, 78, 8);
    ctx.fillRect(30, 84, 92, 8);
    ctx.fillRect(30, 102, 60, 8);
  }

  ctx.fillStyle = accent;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIKERS VERIFIED', 80, 134);

  return canvas.toDataUrl('image/png');
}

Future<String?> pickDevicePhotoDataUrl({bool preferFrontCamera = true}) async {
  final completer = Completer<String?>();
  final input = html.FileUploadInputElement()
    ..accept = 'image/*'
    ..setAttribute('capture', preferFrontCamera ? 'user' : 'environment');

  late StreamSubscription<html.Event> changeSub;
  changeSub = input.onChange.listen((_) {
    changeSub.cancel();
    final files = input.files;
    if (files == null || files.isEmpty) {
      if (!completer.isCompleted) completer.complete(null);
      return;
    }
    final reader = html.FileReader();
    reader.onLoadEnd.listen((_) {
      final result = reader.result;
      if (result is String) {
        if (!completer.isCompleted) completer.complete(result);
      } else if (result is Uint8List) {
        final encoded = 'data:image/jpeg;base64,${base64Encode(result)}';
        if (!completer.isCompleted) completer.complete(encoded);
      } else {
        if (!completer.isCompleted) completer.complete(null);
      }
    });
    reader.readAsDataUrl(files.first);
  });

  input.click();
  return completer.future.timeout(
    const Duration(seconds: 60),
    onTimeout: () => null,
  );
}
