import 'package:flutter/material.dart';
import '../models/user_model.dart';
import '../services/firebase_service.dart';

class ProfileProvider extends ChangeNotifier {
  List<UserModel> _profiles = [];
  List<UserModel> _filteredProfiles = [];
  final List<String> _shortlistedIds = [];
  final List<String> _sentInterestIds = [];
  List<String> _receivedInterestIds = [];
  bool _isLoading = false;
  bool _hasActiveFilter = false;
  String? _currentUserId;

  List<UserModel> get profiles =>
      _hasActiveFilter ? _filteredProfiles : _profiles;
  List<UserModel> get allProfiles => _profiles;
  List<String> get shortlistedIds => _shortlistedIds;
  List<String> get sentInterestIds => _sentInterestIds;
  List<String> get receivedInterestIds => _receivedInterestIds;
  bool get isLoading => _isLoading;

  List<UserModel> get shortlistedProfiles =>
      _profiles.where((p) => _shortlistedIds.contains(p.id)).toList();

  List<UserModel> get sentInterestProfiles =>
      _profiles.where((p) => _sentInterestIds.contains(p.id)).toList();

  List<UserModel> get receivedInterestProfiles =>
      _profiles.where((p) => _receivedInterestIds.contains(p.id)).toList();

  void setCurrentUser(String userId) {
    _currentUserId = userId;
  }

  /// Load all profiles from Firestore + shortlist/interest state
  Future<void> loadProfiles() async {
    if (_currentUserId == null || _isLoading) return;
    _isLoading = true;
    notifyListeners();

    try {
      _profiles = await FirebaseService.fetchProfiles(
        currentUserId: _currentUserId!,
      );
    } catch (e) {
      debugPrint('Error loading profiles: $e');
    }

    try {
      final shortlistIds =
          await FirebaseService.getShortlistedIds(_currentUserId!);
      _shortlistedIds.clear();
      _shortlistedIds.addAll(shortlistIds);
    } catch (e) {
      debugPrint('Error loading shortlist: $e');
    }

    try {
      final sentIds =
          await FirebaseService.getSentInterestIds(_currentUserId!);
      _sentInterestIds.clear();
      _sentInterestIds.addAll(sentIds);
    } catch (e) {
      debugPrint('Error loading sent interests: $e');
    }

    try {
      _receivedInterestIds =
          await FirebaseService.getReceivedInterestIds(_currentUserId!);
    } catch (e) {
      debugPrint('Error loading received interests: $e');
    }

    _isLoading = false;
    notifyListeners();
  }

  /// Toggle shortlist — persists to Firestore
  Future<void> toggleShortlist(String profileId) async {
    if (_currentUserId == null) return;

    if (_shortlistedIds.contains(profileId)) {
      _shortlistedIds.remove(profileId);
      notifyListeners();
      await FirebaseService.removeFromShortlist(_currentUserId!, profileId);
    } else {
      _shortlistedIds.add(profileId);
      notifyListeners();
      await FirebaseService.addToShortlist(_currentUserId!, profileId);
    }
  }

  /// Send interest — persists to Firestore
  Future<void> sendInterest(String profileId) async {
    if (_currentUserId == null) return;
    if (_sentInterestIds.contains(profileId)) return;

    _sentInterestIds.add(profileId);
    notifyListeners();
    await FirebaseService.sendInterest(_currentUserId!, profileId);
  }

  /// Accept a received interest
  Future<void> acceptInterest(String fromId) async {
    if (_currentUserId == null) return;
    _receivedInterestIds.remove(fromId);
    notifyListeners();
    await FirebaseService.acceptInterest(_currentUserId!, fromId);
  }

  /// Reject a received interest
  Future<void> rejectInterest(String fromId) async {
    if (_currentUserId == null) return;
    _receivedInterestIds.remove(fromId);
    notifyListeners();
    await FirebaseService.rejectInterest(_currentUserId!, fromId);
  }

  /// Local filter on already-loaded profiles
  void filterProfiles({
    String? gender,
    int? minAge,
    int? maxAge,
    String? religion,
    String? motherTongue,
    String? education,
    String? state,
    String? maritalStatus,
  }) {
    _hasActiveFilter = true;
    _filteredProfiles = _profiles.where((profile) {
      if (gender != null && gender.isNotEmpty && profile.gender != gender) {
        return false;
      }
      if (minAge != null && profile.age < minAge) return false;
      if (maxAge != null && profile.age > maxAge) return false;
      if (religion != null &&
          religion.isNotEmpty &&
          profile.religion != religion) {
        return false;
      }
      if (motherTongue != null &&
          motherTongue.isNotEmpty &&
          profile.motherTongue != motherTongue) {
        return false;
      }
      if (education != null &&
          education.isNotEmpty &&
          profile.education != education) {
        return false;
      }
      if (state != null && state.isNotEmpty && profile.state != state) {
        return false;
      }
      if (maritalStatus != null &&
          maritalStatus.isNotEmpty &&
          profile.maritalStatus != maritalStatus) {
        return false;
      }
      return true;
    }).toList();
    notifyListeners();
  }

  void clearFilters() {
    _hasActiveFilter = false;
    _filteredProfiles = [];
    notifyListeners();
  }

  UserModel? getProfileById(String id) {
    try {
      return _profiles.firstWhere((p) => p.id == id);
    } catch (_) {
      return null;
    }
  }

  /// Clear everything on logout
  void clear() {
    _profiles = [];
    _filteredProfiles = [];
    _shortlistedIds.clear();
    _sentInterestIds.clear();
    _receivedInterestIds = [];
    _hasActiveFilter = false;
    _currentUserId = null;
    notifyListeners();
  }
}
