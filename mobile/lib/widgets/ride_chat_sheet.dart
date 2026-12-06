import 'package:flutter/material.dart';
import '../services/live_dispatch_service.dart';
import 'hikers_text_input.dart';

Future<void> showRideChatSheet({
  required BuildContext context,
  required String title,
  required String myRole, // 'passenger' | 'driver'
  required ValueNotifier<List<RideChatMessage>> messagesNotifier,
  required Future<void> Function(String text) onSend,
}) async {
  final quickReplies = myRole == 'driver'
      ? const [
          "I'm outside at pickup",
          '2 mins away',
          'Hazards are on',
          'Stuck in traffic, almost there',
        ]
      : const [
          "I'm at the main gate",
          'Coming out in 1 min',
          'Please hoot outside',
          'On my way down now',
        ];

  final ctrl = TextEditingController();

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: const Color(0xFF0B1320),
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 14,
        bottom: MediaQuery.of(ctx).viewInsets.bottom + 16,
      ),
      child: SizedBox(
        height: 360,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    const Icon(Icons.chat_bubble_outline, size: 16, color: Color(0xFFF59E0B)),
                    const SizedBox(width: 8),
                    Text(
                      title,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                IconButton(
                  icon: const Icon(Icons.close, size: 18, color: Color(0xFF94A3B8)),
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
              ],
            ),
            const Divider(color: Color(0xFF1E293B), height: 8),
            Expanded(
              child: ValueListenableBuilder<List<RideChatMessage>>(
                valueListenable: messagesNotifier,
                builder: (_, list, __) {
                  if (list.isEmpty) {
                    return const Center(
                      child: Text(
                        'No messages yet. Tap a quick reply or type below.',
                        style: TextStyle(color: Color(0xFF64748B), fontSize: 12),
                      ),
                    );
                  }
                  return ListView.builder(
                    itemCount: list.length,
                    itemBuilder: (_, idx) {
                      final m = list[idx];
                      final isMe = m.senderRole == myRole;
                      return Align(
                        alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                        child: Container(
                          margin: const EdgeInsets.symmetric(vertical: 4),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                          constraints: const BoxConstraints(maxWidth: 260),
                          decoration: BoxDecoration(
                            color: isMe ? const Color(0xFFF59E0B) : const Color(0xFF1E293B),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                m.senderName,
                                style: TextStyle(
                                  color: isMe ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
                                  fontSize: 9,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                m.text,
                                style: TextStyle(
                                  color: isMe ? const Color(0xFF0F172A) : Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  );
                },
              ),
            ),
            const SizedBox(height: 6),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: quickReplies.map((qr) {
                  return Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: InkWell(
                      onTap: () => onSend(qr),
                      borderRadius: BorderRadius.circular(14),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1E293B),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFF334155)),
                        ),
                        child: Text(
                          qr,
                          style: const TextStyle(
                            color: Color(0xFFE2E8F0),
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFF334155)),
                    ),
                    child: HikersTextInput(
                      controller: ctrl,
                      hintText: 'Type message...',
                      style: const TextStyle(color: Colors.white, fontSize: 12),
                      hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFF59E0B),
                    foregroundColor: const Color(0xFF0F172A),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () {
                    final txt = ctrl.text.trim();
                    if (txt.isEmpty) return;
                    ctrl.clear();
                    onSend(txt);
                  },
                  child: const Icon(Icons.send, size: 16),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );

  ctrl.dispose();
}
