import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'dart:io';
import '../models/user_model.dart';

class FirebaseService {
  static final FirebaseAuth _auth = FirebaseAuth.instance;
  static final FirebaseFirestore _firestore = FirebaseFirestore.instance;
  static final FirebaseStorage _storage = FirebaseStorage.instance;
  static final GoogleSignIn _googleSignIn = GoogleSignIn();

  static Future<void> initialize() async {
    await Firebase.initializeApp();
  }

  // ═══════════════════════════════════════════════════════════
  // AUTH
  // ═══════════════════════════════════════════════════════════
  static FirebaseAuth get auth => _auth;
  static User? get currentUser => _auth.currentUser;
  static Stream<User?> get authStateChanges => _auth.authStateChanges();

  static Future<UserCredential> signUpWithEmail(
      String email, String password) async {
    return await _auth.createUserWithEmailAndPassword(
        email: email, password: password);
  }

  static Future<UserCredential> signInWithEmail(
      String email, String password) async {
    return await _auth.signInWithEmailAndPassword(
        email: email, password: password);
  }

  static Future<void> verifyPhone({
    required String phoneNumber,
    required Function(PhoneAuthCredential) onVerificationCompleted,
    required Function(FirebaseAuthException) onVerificationFailed,
    required Function(String, int?) onCodeSent,
    required Function(String) onCodeAutoRetrievalTimeout,
  }) async {
    await _auth.verifyPhoneNumber(
      phoneNumber: phoneNumber,
      verificationCompleted: onVerificationCompleted,
      verificationFailed: onVerificationFailed,
      codeSent: onCodeSent,
      codeAutoRetrievalTimeout: onCodeAutoRetrievalTimeout,
    );
  }

  static Future<UserCredential> verifyOtp(
      String verificationId, String otp) async {
    final credential = PhoneAuthProvider.credential(
        verificationId: verificationId, smsCode: otp);
    return await _auth.signInWithCredential(credential);
  }

  static Future<UserCredential?> signInWithGoogle() async {
    final googleUser = await _googleSignIn.signIn();
    if (googleUser == null) return null;
    final googleAuth = await googleUser.authentication;
    final credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken, idToken: googleAuth.idToken);
    return await _auth.signInWithCredential(credential);
  }

  static Future<void> signOut() async {
    await _googleSignIn.signOut();
    await _auth.signOut();
  }

  static Future<void> sendPasswordReset(String email) async {
    await _auth.sendPasswordResetEmail(email: email);
  }

  static Future<void> deleteAccount() async {
    final uid = _auth.currentUser?.uid;
    if (uid != null) {
      await usersCollection.doc(uid).delete();
    }
    await _auth.currentUser?.delete();
  }

  // ═══════════════════════════════════════════════════════════
  // FIRESTORE — USERS
  // ═══════════════════════════════════════════════════════════
  static CollectionReference<Map<String, dynamic>> get usersCollection =>
      _firestore.collection('users');

  static Future<void> createUserProfile(UserModel user) async {
    await usersCollection.doc(user.id).set(user.toJson());
  }

  static Future<void> updateUserProfile(
      String userId, Map<String, dynamic> data) async {
    data['last_active'] = FieldValue.serverTimestamp();
    await usersCollection.doc(userId).update(data);
  }

  static Future<UserModel?> getUserProfile(String userId) async {
    final doc = await usersCollection.doc(userId).get();
    if (!doc.exists || doc.data() == null) return null;
    return UserModel.fromJson({...doc.data()!, 'id': doc.id});
  }

  static Stream<DocumentSnapshot<Map<String, dynamic>>> getUserProfileStream(
      String userId) {
    return usersCollection.doc(userId).snapshots();
  }

  /// Fetch all users except current user, optionally filter by gender
  static Future<List<UserModel>> fetchProfiles({
    required String currentUserId,
    String? gender,
    int limit = 50,
  }) async {
    Query<Map<String, dynamic>> query = usersCollection;
    if (gender != null && gender.isNotEmpty) {
      query = query.where('gender', isEqualTo: gender);
    }
    query = query.limit(limit);
    final snapshot = await query.get();
    return snapshot.docs
        .where((doc) => doc.id != currentUserId)
        .map((doc) => UserModel.fromJson({...doc.data(), 'id': doc.id}))
        .toList();
  }

  /// Search profiles with filters
  static Future<List<UserModel>> searchProfiles({
    required String currentUserId,
    String? gender,
    String? religion,
    String? motherTongue,
    String? education,
    String? state,
    String? maritalStatus,
  }) async {
    Query<Map<String, dynamic>> query = usersCollection;
    if (gender != null && gender.isNotEmpty) {
      query = query.where('gender', isEqualTo: gender);
    }
    if (religion != null && religion.isNotEmpty) {
      query = query.where('religion', isEqualTo: religion);
    }
    if (motherTongue != null && motherTongue.isNotEmpty) {
      query = query.where('mother_tongue', isEqualTo: motherTongue);
    }
    if (maritalStatus != null && maritalStatus.isNotEmpty) {
      query = query.where('marital_status', isEqualTo: maritalStatus);
    }
    final snapshot = await query.get();
    return snapshot.docs
        .where((doc) => doc.id != currentUserId)
        .map((doc) => UserModel.fromJson({...doc.data(), 'id': doc.id}))
        .toList();
  }

  // ═══════════════════════════════════════════════════════════
  // FIRESTORE — SHORTLIST
  // ═══════════════════════════════════════════════════════════
  static Future<void> addToShortlist(String userId, String profileId) async {
    await usersCollection
        .doc(userId)
        .collection('shortlist')
        .doc(profileId)
        .set({'added_at': FieldValue.serverTimestamp()});
  }

  static Future<void> removeFromShortlist(
      String userId, String profileId) async {
    await usersCollection
        .doc(userId)
        .collection('shortlist')
        .doc(profileId)
        .delete();
  }

  static Future<List<String>> getShortlistedIds(String userId) async {
    final snapshot =
        await usersCollection.doc(userId).collection('shortlist').get();
    return snapshot.docs.map((doc) => doc.id).toList();
  }

  // ═══════════════════════════════════════════════════════════
  // FIRESTORE — INTERESTS
  // ═══════════════════════════════════════════════════════════
  static Future<void> sendInterest(String fromId, String toId) async {
    final batch = _firestore.batch();
    batch.set(
      usersCollection.doc(fromId).collection('sent_interests').doc(toId),
      {'to': toId, 'status': 'pending', 'sent_at': FieldValue.serverTimestamp()},
    );
    batch.set(
      usersCollection.doc(toId).collection('received_interests').doc(fromId),
      {'from': fromId, 'status': 'pending', 'sent_at': FieldValue.serverTimestamp()},
    );
    await batch.commit();
  }

  static Future<void> acceptInterest(String userId, String fromId) async {
    final batch = _firestore.batch();
    batch.update(
      usersCollection.doc(userId).collection('received_interests').doc(fromId),
      {'status': 'accepted', 'responded_at': FieldValue.serverTimestamp()},
    );
    batch.update(
      usersCollection.doc(fromId).collection('sent_interests').doc(userId),
      {'status': 'accepted', 'responded_at': FieldValue.serverTimestamp()},
    );
    await batch.commit();
  }

  static Future<void> rejectInterest(String userId, String fromId) async {
    final batch = _firestore.batch();
    batch.update(
      usersCollection.doc(userId).collection('received_interests').doc(fromId),
      {'status': 'rejected', 'responded_at': FieldValue.serverTimestamp()},
    );
    batch.update(
      usersCollection.doc(fromId).collection('sent_interests').doc(userId),
      {'status': 'rejected', 'responded_at': FieldValue.serverTimestamp()},
    );
    await batch.commit();
  }

  static Future<List<String>> getSentInterestIds(String userId) async {
    final snapshot = await usersCollection
        .doc(userId)
        .collection('sent_interests')
        .get();
    return snapshot.docs.map((doc) => doc.id).toList();
  }

  static Future<List<String>> getReceivedInterestIds(String userId) async {
    final snapshot = await usersCollection
        .doc(userId)
        .collection('received_interests')
        .where('status', isEqualTo: 'pending')
        .get();
    return snapshot.docs.map((doc) => doc.id).toList();
  }

  // ═══════════════════════════════════════════════════════════
  // FIRESTORE — USER SETTINGS (sub-documents)
  // ═══════════════════════════════════════════════════════════
  static DocumentReference<Map<String, dynamic>> _settingsDoc(
      String userId, String key) {
    return usersCollection.doc(userId).collection('settings').doc(key);
  }

  // Partner Preferences
  static Future<void> savePartnerPreferences(
      String userId, Map<String, dynamic> prefs) async {
    await _settingsDoc(userId, 'partner_preferences').set(prefs);
  }

  static Future<Map<String, dynamic>?> getPartnerPreferences(
      String userId) async {
    final doc = await _settingsDoc(userId, 'partner_preferences').get();
    return doc.data();
  }

  // Notification Settings
  static Future<void> saveNotificationSettings(
      String userId, Map<String, dynamic> settings) async {
    await _settingsDoc(userId, 'notifications').set(settings);
  }

  static Future<Map<String, dynamic>?> getNotificationSettings(
      String userId) async {
    final doc = await _settingsDoc(userId, 'notifications').get();
    return doc.data();
  }

  // Privacy Settings
  static Future<void> savePrivacySettings(
      String userId, Map<String, dynamic> settings) async {
    await _settingsDoc(userId, 'privacy').set(settings);
  }

  static Future<Map<String, dynamic>?> getPrivacySettings(
      String userId) async {
    final doc = await _settingsDoc(userId, 'privacy').get();
    return doc.data();
  }

  // Verification
  static Future<void> saveVerificationStatus(
      String userId, Map<String, dynamic> data) async {
    await _settingsDoc(userId, 'verification').set(data);
  }

  static Future<Map<String, dynamic>?> getVerificationStatus(
      String userId) async {
    final doc = await _settingsDoc(userId, 'verification').get();
    return doc.data();
  }

  // ═══════════════════════════════════════════════════════════
  // STORAGE
  // ═══════════════════════════════════════════════════════════
  static Future<String> uploadProfileImage(
      String userId, File imageFile) async {
    final ref = _storage
        .ref()
        .child('profile_images/$userId/${DateTime.now().millisecondsSinceEpoch}.jpg');
    await ref.putFile(imageFile);
    return await ref.getDownloadURL();
  }

  static Future<void> deletePhoto(String photoUrl) async {
    try {
      final ref = _storage.refFromURL(photoUrl);
      await ref.delete();
    } catch (_) {}
  }

  // ═══════════════════════════════════════════════════════════
  // FIRESTORE — CHAT
  // ═══════════════════════════════════════════════════════════
  static CollectionReference<Map<String, dynamic>> get chatsCollection =>
      _firestore.collection('chats');

  /// Generate a deterministic thread ID from two user IDs
  static String getChatThreadId(String uid1, String uid2) {
    final sorted = [uid1, uid2]..sort();
    return '${sorted[0]}_${sorted[1]}';
  }

  /// Create or get an existing chat thread between two users
  static Future<String> getOrCreateThread({
    required String currentUid,
    required String otherUid,
    required String otherUserName,
    required String currentUserName,
    String? otherUserImage,
    String? currentUserImage,
  }) async {
    final threadId = getChatThreadId(currentUid, otherUid);
    final doc = await chatsCollection.doc(threadId).get();

    if (!doc.exists) {
      await chatsCollection.doc(threadId).set({
        'participants': [currentUid, otherUid],
        'participant_names': {
          currentUid: currentUserName,
          otherUid: otherUserName,
        },
        'participant_images': {
          currentUid: currentUserImage,
          otherUid: otherUserImage,
        },
        'last_message': '',
        'last_message_time': FieldValue.serverTimestamp(),
        'last_sender_id': '',
        'created_at': FieldValue.serverTimestamp(),
        'unread_count': {currentUid: 0, otherUid: 0},
      });
    }
    return threadId;
  }

  /// Stream all chat threads for a user (real-time)
  static Stream<QuerySnapshot<Map<String, dynamic>>> getChatThreads(
      String userId) {
    return chatsCollection
        .where('participants', arrayContains: userId)
        .orderBy('last_message_time', descending: true)
        .snapshots();
  }

  /// Send a message to a thread
  static Future<void> sendChatMessage({
    required String threadId,
    required String senderId,
    required String message,
    String type = 'text',
  }) async {
    final batch = _firestore.batch();

    // Add message to subcollection
    final msgRef = chatsCollection.doc(threadId).collection('messages').doc();
    batch.set(msgRef, {
      'sender_id': senderId,
      'message': message,
      'type': type,
      'timestamp': FieldValue.serverTimestamp(),
      'is_read': false,
    });

    // Update thread metadata
    batch.update(chatsCollection.doc(threadId), {
      'last_message': message,
      'last_message_time': FieldValue.serverTimestamp(),
      'last_sender_id': senderId,
    });

    await batch.commit();
  }

  /// Stream messages in a thread (real-time)
  static Stream<QuerySnapshot<Map<String, dynamic>>> getChatMessages(
      String threadId) {
    return chatsCollection
        .doc(threadId)
        .collection('messages')
        .orderBy('timestamp', descending: false)
        .snapshots();
  }

  /// Mark all messages in a thread as read for a user
  static Future<void> markMessagesAsRead(
      String threadId, String userId) async {
    final unread = await chatsCollection
        .doc(threadId)
        .collection('messages')
        .where('is_read', isEqualTo: false)
        .get();

    final batch = _firestore.batch();
    for (final doc in unread.docs) {
      if (doc.data()['sender_id'] != userId) {
        batch.update(doc.reference, {'is_read': true});
      }
    }
    await batch.commit();
  }
}
