import 'dart:async';
import 'package:flutter/material.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import '../models/chat_model.dart';
import '../services/firebase_service.dart';

class ChatProvider extends ChangeNotifier {
  List<ChatThread> _threads = [];
  bool _isLoading = false;
  String? _currentUserId;
  StreamSubscription<QuerySnapshot<Map<String, dynamic>>>? _threadsSub;

  List<ChatThread> get threads => _threads;
  bool get isLoading => _isLoading;
  String? get currentUserId => _currentUserId;

  int get totalUnread {
    // Count threads where last message was NOT sent by current user
    // and there are unread messages (simplified — for accurate counts,
    // you'd track per-user unread in Firestore)
    return _threads.where((t) {
      return t.lastMessage.isNotEmpty &&
          t.lastSenderId.isNotEmpty &&
          t.lastSenderId != _currentUserId;
    }).length;
  }

  /// Start listening to chat threads for the current user
  void startListening(String userId) {
    if (_currentUserId == userId && _threadsSub != null) return;
    _currentUserId = userId;
    _isLoading = true;
    notifyListeners();

    _threadsSub?.cancel();
    _threadsSub = FirebaseService.getChatThreads(userId).listen(
      (snapshot) {
        _threads = snapshot.docs
            .map((doc) => ChatThread.fromFirestore(doc.id, doc.data()))
            .where((t) => t.lastMessage.isNotEmpty) // hide empty threads
            .toList();
        _isLoading = false;
        notifyListeners();
      },
      onError: (e) {
        debugPrint('Chat threads error: $e');
        _isLoading = false;
        notifyListeners();
      },
    );
  }

  /// Create or get a thread and return the thread ID
  Future<String> startChat({
    required String otherUid,
    required String otherUserName,
    required String currentUserName,
    String? otherUserImage,
    String? currentUserImage,
  }) async {
    if (_currentUserId == null) throw Exception('Not logged in');
    return await FirebaseService.getOrCreateThread(
      currentUid: _currentUserId!,
      otherUid: otherUid,
      otherUserName: otherUserName,
      currentUserName: currentUserName,
      otherUserImage: otherUserImage,
      currentUserImage: currentUserImage,
    );
  }

  /// Send a message
  Future<void> sendMessage(String threadId, String message) async {
    if (_currentUserId == null || message.trim().isEmpty) return;
    await FirebaseService.sendChatMessage(
      threadId: threadId,
      senderId: _currentUserId!,
      message: message.trim(),
    );
  }

  /// Get a real-time stream of messages for a thread
  Stream<List<ChatMessage>> getMessagesStream(String threadId) {
    return FirebaseService.getChatMessages(threadId).map((snapshot) {
      return snapshot.docs
          .map((doc) => ChatMessage.fromFirestore(doc.id, doc.data()))
          .toList();
    });
  }

  /// Mark messages as read
  Future<void> markAsRead(String threadId) async {
    if (_currentUserId == null) return;
    await FirebaseService.markMessagesAsRead(threadId, _currentUserId!);
  }

  void clear() {
    _threadsSub?.cancel();
    _threadsSub = null;
    _threads = [];
    _currentUserId = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _threadsSub?.cancel();
    super.dispose();
  }
}
