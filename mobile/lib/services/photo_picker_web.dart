// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use
import 'dart:async';
import 'dart:html' as html;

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
  final mediaDevices = html.window.navigator.mediaDevices;
  if (mediaDevices == null) return null;

  var currentFront = preferFrontCamera;
  html.MediaStream? stream;
  try {
    stream = await mediaDevices.getUserMedia({
      'video': {'facingMode': currentFront ? 'user' : 'environment'},
      'audio': false,
    });
  } catch (_) {
    return null;
  }

  final completer = Completer<String?>();
  final overlay = html.DivElement()
    ..style.position = 'fixed'
    ..style.top = '0'
    ..style.right = '0'
    ..style.bottom = '0'
    ..style.left = '0'
    ..style.backgroundColor = 'rgba(2, 6, 23, 0.94)'
    ..style.zIndex = '99999'
    ..style.display = 'flex'
    ..style.flexDirection = 'column'
    ..style.alignItems = 'center'
    ..style.justifyContent = 'center'
    ..style.padding = '20px'
    ..style.fontFamily = 'sans-serif';

  final badge = html.DivElement()
    ..text = currentFront
        ? 'SELFIE CAMERA • SAVED AS PROFILE PICTURE'
        : 'LIVE PICTURE CAMERA (NOT A SELFIE) • EASY DRIVER ID'
    ..style.color = '#34D399'
    ..style.fontSize = '11px'
    ..style.fontWeight = '800'
    ..style.letterSpacing = '0.08em'
    ..style.marginBottom = '12px'
    ..style.textAlign = 'center';

  final frameBox = html.DivElement()
    ..style.position = 'relative'
    ..style.width = 'min(92vw, 380px)'
    ..style.aspectRatio = '4 / 3'
    ..style.borderRadius = '16px'
    ..style.overflow = 'hidden'
    ..style.border = '2px solid #F59E0B'
    ..style.backgroundColor = '#0F172A';

  final video = html.VideoElement()
    ..autoplay = true
    ..muted = true
    ..setAttribute('playsinline', 'true')
    ..srcObject = stream
    ..style.width = '100%'
    ..style.height = '100%'
    ..style.objectFit = 'cover';

  final guideRing = html.DivElement()
    ..style.position = 'absolute'
    ..style.pointerEvents = 'none';

  final hint = html.DivElement()
    ..style.color = '#CBD5E1'
    ..style.fontSize = '12px'
    ..style.marginTop = '10px'
    ..style.textAlign = 'center';

  void syncCameraModeUi() {
    badge.text = currentFront
        ? 'SELFIE CAMERA • SAVED AS PROFILE PICTURE'
        : 'LIVE PICTURE CAMERA (NOT A SELFIE) • EASY DRIVER ID';
    video.style.transform = currentFront ? 'scaleX(-1)' : 'none';
    if (currentFront) {
      guideRing
        ..style.top = '14%'
        ..style.right = '26%'
        ..style.bottom = '14%'
        ..style.left = '26%'
        ..style.border = '2px dashed rgba(245, 158, 11, 0.85)'
        ..style.borderRadius = '999px';
      hint.text = 'Center your face inside the ring — used as your profile picture.';
    } else {
      guideRing
        ..style.top = '10%'
        ..style.right = '14%'
        ..style.bottom = '10%'
        ..style.left = '14%'
        ..style.border = '2px dashed rgba(52, 211, 153, 0.85)'
        ..style.borderRadius = '14px';
      hint.text = 'Take a live picture of yourself (not a selfie) so your driver can spot you.';
    }
  }

  syncCameraModeUi();
  frameBox.children.addAll([video, guideRing]);

  final btnRow = html.DivElement()
    ..style.display = 'flex'
    ..style.flexWrap = 'wrap'
    ..style.justifyContent = 'center'
    ..style.gap = '10px'
    ..style.marginTop = '16px';

  final captureBtn = html.ButtonElement()
    ..text = 'TAKE LIVE PHOTO'
    ..style.backgroundColor = '#F59E0B'
    ..style.color = '#0F172A'
    ..style.border = 'none'
    ..style.borderRadius = '10px'
    ..style.padding = '11px 18px'
    ..style.fontWeight = '900'
    ..style.fontSize = '12px'
    ..style.cursor = 'pointer';

  final switchBtn = html.ButtonElement()
    ..text = 'SWITCH CAMERA'
    ..style.backgroundColor = '#0F172A'
    ..style.color = '#FCD34D'
    ..style.border = '1px solid #F59E0B'
    ..style.borderRadius = '10px'
    ..style.padding = '11px 14px'
    ..style.fontWeight = '700'
    ..style.fontSize = '12px'
    ..style.cursor = 'pointer';

  final cancelBtn = html.ButtonElement()
    ..text = 'CANCEL'
    ..style.backgroundColor = '#1E293B'
    ..style.color = '#CBD5E1'
    ..style.border = '1px solid #334155'
    ..style.borderRadius = '10px'
    ..style.padding = '11px 16px'
    ..style.fontWeight = '700'
    ..style.fontSize = '12px'
    ..style.cursor = 'pointer';

  btnRow.children.addAll([captureBtn, switchBtn, cancelBtn]);
  overlay.children.addAll([badge, frameBox, hint, btnRow]);
  html.document.body?.append(overlay);

  void stopStream() {
    try {
      for (final track in stream?.getTracks() ?? const <html.MediaStreamTrack>[]) {
        track.stop();
      }
    } catch (_) {}
  }

  switchBtn.onClick.listen((_) async {
    currentFront = !currentFront;
    stopStream();
    try {
      stream = await mediaDevices.getUserMedia({
        'video': {'facingMode': currentFront ? 'user' : 'environment'},
        'audio': false,
      });
      video.srcObject = stream;
      syncCameraModeUi();
      await video.play();
    } catch (_) {
      currentFront = !currentFront;
    }
  });

  void cleanup([String? dataUrl]) {
    stopStream();
    overlay.remove();
    if (!completer.isCompleted) completer.complete(dataUrl);
  }

  captureBtn.onClick.listen((_) {
    final width = video.videoWidth > 0 ? video.videoWidth : 640;
    final height = video.videoHeight > 0 ? video.videoHeight : 480;
    final canvas = html.CanvasElement(width: width, height: height);
    final ctx = canvas.context2D;
    ctx.drawImageScaled(video, 0, 0, width, height);
    cleanup(canvas.toDataUrl('image/jpeg', 0.85));
  });

  cancelBtn.onClick.listen((_) => cleanup(null));

  try {
    await video.play();
  } catch (_) {}

  return completer.future.timeout(
    const Duration(seconds: 90),
    onTimeout: () {
      cleanup(null);
      return null;
    },
  );
}
