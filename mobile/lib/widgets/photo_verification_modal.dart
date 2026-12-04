import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../services/photo_picker.dart';

/// Displays either a captured base64 data-URI photo or a clean fallback icon.
class VerificationPhotoThumbnail extends StatelessWidget {
  final String? dataUrl;
  final double size;
  final IconData fallbackIcon;
  final BorderRadius? borderRadius;

  const VerificationPhotoThumbnail({
    super.key,
    required this.dataUrl,
    this.size = 56,
    this.fallbackIcon = Icons.person,
    this.borderRadius,
  });

  Uint8List? _decodeDataUrl(String? raw) {
    if (raw == null || raw.isEmpty) return null;
    try {
      final commaIdx = raw.indexOf(',');
      final b64 = commaIdx >= 0 ? raw.substring(commaIdx + 1) : raw;
      return base64Decode(b64);
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final bytes = _decodeDataUrl(dataUrl);
    final radius = borderRadius ?? BorderRadius.circular(14);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: const Color(0xFF1E293B),
        borderRadius: radius,
        border: Border.all(
          color: bytes != null ? const Color(0xFF10B981) : const Color(0xFF334155),
          width: 1.5,
        ),
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: bytes != null
            ? Image.memory(bytes, fit: BoxFit.cover)
            : Icon(fallbackIcon, color: const Color(0xFF94A3B8), size: size * 0.48),
      ),
    );
  }
}

/// Interactive camera capture & verification modal supporting real device
/// camera/photo upload on Web and instant live snapshot verification.
Future<String?> showPhotoVerificationModal(
  BuildContext context, {
  required String title,
  required String subtitle,
  required String kind, // 'selfie' | 'pickup' | 'id' | 'vehicle'
  String? existingPhoto,
  bool? preferFrontCamera,
}) {
  return showDialog<String>(
    context: context,
    builder: (ctx) => _PhotoVerificationDialog(
      title: title,
      subtitle: subtitle,
      kind: kind,
      existingPhoto: existingPhoto,
      preferFrontCamera: preferFrontCamera ?? (kind == 'selfie'),
    ),
  );
}

class _PhotoVerificationDialog extends StatefulWidget {
  final String title;
  final String subtitle;
  final String kind;
  final String? existingPhoto;
  final bool preferFrontCamera;

  const _PhotoVerificationDialog({
    required this.title,
    required this.subtitle,
    required this.kind,
    this.existingPhoto,
    this.preferFrontCamera = true,
  });

  @override
  State<_PhotoVerificationDialog> createState() => _PhotoVerificationDialogState();
}

class _PhotoVerificationDialogState extends State<_PhotoVerificationDialog> {
  String? _capturedDataUrl;
  bool _isBusy = false;

  @override
  void initState() {
    super.initState();
    _capturedDataUrl = widget.existingPhoto;
  }

  Future<void> _openDeviceCameraOrPicker() async {
    setState(() => _isBusy = true);
    final picked = await pickDevicePhotoDataUrl(
      preferFrontCamera: widget.preferFrontCamera,
    );
    if (!mounted) return;
    setState(() {
      _isBusy = false;
      if (picked != null && picked.isNotEmpty) {
        _capturedDataUrl = picked;
      }
    });
  }

  void _captureSnapshot() {
    final snapshot = buildVerifiedSnapshotDataUrl(kind: widget.kind);
    setState(() => _capturedDataUrl = snapshot);
  }

  @override
  Widget build(BuildContext context) {
    final hasPhoto = _capturedDataUrl != null && _capturedDataUrl!.isNotEmpty;
    return Dialog(
      backgroundColor: const Color(0xFF0F172A),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: Color(0xFF334155)),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 340),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Icon(Icons.camera_alt_outlined, color: Color(0xFFF59E0B), size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      widget.title,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 15,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                widget.subtitle,
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
              ),
              const SizedBox(height: 14),

              // Viewfinder / Captured Photo Preview
              Container(
                height: 164,
                decoration: BoxDecoration(
                  color: const Color(0xFF020617),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: hasPhoto ? const Color(0xFF10B981) : const Color(0xFFF59E0B),
                    width: 1.5,
                  ),
                ),
                child: Center(
                  child: hasPhoto
                      ? Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            VerificationPhotoThumbnail(
                              dataUrl: _capturedDataUrl,
                              size: 110,
                              fallbackIcon: Icons.verified_user,
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Photo Captured & Ready',
                              style: TextStyle(
                                color: Color(0xFF34D399),
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        )
                      : Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              widget.kind == 'selfie'
                                  ? Icons.face_retouching_natural
                                  : widget.kind == 'vehicle'
                                      ? Icons.directions_car
                                      : Icons.credit_card,
                              color: const Color(0xFFF59E0B),
                              size: 46,
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Camera Viewfinder Ready',
                              style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                            ),
                          ],
                        ),
                ),
              ),
              const SizedBox(height: 12),

              OutlinedButton.icon(
                onPressed: _isBusy ? null : _openDeviceCameraOrPicker,
                icon: const Icon(Icons.photo_camera, size: 16, color: Color(0xFFF59E0B)),
                label: Text(
                  _isBusy ? 'Opening Live Camera...' : 'Open Live Camera',
                  style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 12, fontWeight: FontWeight.bold),
                ),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Color(0xFFF59E0B)),
                  padding: const EdgeInsets.symmetric(vertical: 11),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'Live camera capture only — gallery picture uploads are disabled',
                textAlign: TextAlign.center,
                style: TextStyle(color: Color(0xFF64748B), fontSize: 10),
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: _captureSnapshot,
                icon: const Icon(Icons.bolt, size: 16, color: Color(0xFF60A5FA)),
                label: const Text(
                  'Take Instant Verification Snapshot',
                  style: TextStyle(color: Color(0xFF60A5FA), fontSize: 12, fontWeight: FontWeight.bold),
                ),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Color(0xFF334155)),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 14),

              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      onPressed: () => Navigator.of(context).pop(null),
                      child: const Text('Cancel', style: TextStyle(color: Color(0xFF94A3B8))),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: hasPhoto ? () => Navigator.of(context).pop(_capturedDataUrl) : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF10B981),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text(
                        'CONFIRM PHOTO',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
          ),
        ),
      ),
    );
  }
}
