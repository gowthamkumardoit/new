class ChatMessage {
  final String id;
  final String senderId;
  final String message;
  final String type;
  final DateTime timestamp;
  final bool isRead;

  ChatMessage({
    required this.id,
    required this.senderId,
    required this.message,
    this.type = 'text',
    required this.timestamp,
    this.isRead = false,
  });

  factory ChatMessage.fromFirestore(String docId, Map<String, dynamic> data) {
    return ChatMessage(
      id: docId,
      senderId: data['sender_id'] as String? ?? '',
      message: data['message'] as String? ?? '',
      type: data['type'] as String? ?? 'text',
      timestamp: _parseTimestamp(data['timestamp']),
      isRead: data['is_read'] as bool? ?? false,
    );
  }

  static DateTime _parseTimestamp(dynamic value) {
    if (value == null) return DateTime.now();
    if (value is DateTime) return value;
    // Firestore Timestamp
    try {
      return (value as dynamic).toDate() as DateTime;
    } catch (_) {
      if (value is String) return DateTime.tryParse(value) ?? DateTime.now();
      return DateTime.now();
    }
  }
}

class ChatThread {
  final String id;
  final List<String> participants;
  final Map<String, String> participantNames;
  final Map<String, String?> participantImages;
  final String lastMessage;
  final DateTime lastMessageTime;
  final String lastSenderId;

  ChatThread({
    required this.id,
    required this.participants,
    required this.participantNames,
    required this.participantImages,
    required this.lastMessage,
    required this.lastMessageTime,
    required this.lastSenderId,
  });

  factory ChatThread.fromFirestore(String docId, Map<String, dynamic> data) {
    return ChatThread(
      id: docId,
      participants: List<String>.from(data['participants'] ?? []),
      participantNames: Map<String, String>.from(data['participant_names'] ?? {}),
      participantImages: Map<String, String?>.from(data['participant_images'] ?? {}),
      lastMessage: data['last_message'] as String? ?? '',
      lastMessageTime: ChatMessage._parseTimestamp(data['last_message_time']),
      lastSenderId: data['last_sender_id'] as String? ?? '',
    );
  }

  /// Get the other user's info given the current user's ID
  String otherUserId(String currentUid) {
    return participants.firstWhere((id) => id != currentUid, orElse: () => '');
  }

  String otherUserName(String currentUid) {
    final otherId = otherUserId(currentUid);
    return participantNames[otherId] ?? '';
  }

  String? otherUserImage(String currentUid) {
    final otherId = otherUserId(currentUid);
    return participantImages[otherId];
  }
}
