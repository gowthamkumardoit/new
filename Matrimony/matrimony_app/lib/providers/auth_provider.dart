import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../models/user_model.dart';
import '../services/firebase_service.dart';

class AuthProvider extends ChangeNotifier {
  UserModel? _currentUser;
  bool _isLoading = false;
  bool _isLoggedIn = false;
  bool _isInitialized = false;
  String? _error;
  String? _verificationId;

  UserModel? get currentUser => _currentUser;
  bool get isLoading => _isLoading;
  bool get isLoggedIn => _isLoggedIn;
  bool get isInitialized => _isInitialized;
  String? get error => _error;
  String? get verificationId => _verificationId;
  String? get uid => FirebaseService.currentUser?.uid;

  /// Called once at startup — listens to Firebase auth state.
  void listenToAuthState() {
    FirebaseService.authStateChanges.listen((user) async {
      if (user != null) {
        await _loadUserProfile(user.uid);
        _isLoggedIn = true;
      } else {
        _currentUser = null;
        _isLoggedIn = false;
      }
      _isInitialized = true;
      notifyListeners();
    });
  }

  Future<void> _loadUserProfile(String uid) async {
    final profile = await FirebaseService.getUserProfile(uid);
    _currentUser = profile;
  }

  /// Reload the current user profile from Firestore.
  Future<void> refreshProfile() async {
    final user = FirebaseService.currentUser;
    if (user == null) return;
    await _loadUserProfile(user.uid);
    notifyListeners();
  }

  /// Update profile fields in Firestore and refresh local state.
  Future<void> updateProfile(Map<String, dynamic> data) async {
    final user = FirebaseService.currentUser;
    if (user == null) return;
    await FirebaseService.updateUserProfile(user.uid, data);
    await _loadUserProfile(user.uid);
    notifyListeners();
  }

  // ─── Email + Password ──────────────────────────────────────
  Future<bool> login(String email, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final credential =
          await FirebaseService.signInWithEmail(email, password);
      if (credential.user != null) {
        await _loadUserProfile(credential.user!.uid);
        // Update last active
        await FirebaseService.updateUserProfile(
            credential.user!.uid, {'last_active': DateTime.now().toIso8601String()});
        _isLoggedIn = true;
        _isLoading = false;
        notifyListeners();
        return true;
      }
    } on FirebaseAuthException catch (e) {
      _error = _getFirebaseErrorMessage(e.code);
    } catch (e) {
      _error = e.toString();
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  Future<bool> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String gender,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final credential =
          await FirebaseService.signUpWithEmail(email, password);
      if (credential.user != null) {
        final user = UserModel(
          id: credential.user!.uid,
          name: name,
          email: email,
          phone: phone,
          gender: gender,
          dateOfBirth: DateTime(2000, 1, 1),
          religion: '',
          caste: '',
          motherTongue: '',
          maritalStatus: 'Never Married',
          heightCm: 165,
          education: '',
          occupation: '',
          annualIncome: '',
          city: '',
          state: '',
          country: 'India',
          aboutMe: '',
          createdAt: DateTime.now(),
          lastActive: DateTime.now(),
        );
        await FirebaseService.createUserProfile(user);
        _currentUser = user;
        _isLoggedIn = true;
        _isLoading = false;
        notifyListeners();
        return true;
      }
    } on FirebaseAuthException catch (e) {
      _error = _getFirebaseErrorMessage(e.code);
    } catch (e) {
      _error = e.toString();
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  // ─── Google Sign-In ────────────────────────────────────────
  Future<bool> signInWithGoogle() async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final credential = await FirebaseService.signInWithGoogle();

      // User cancelled the Google account picker
      if (credential == null) {
        _isLoading = false;
        notifyListeners();
        return false;
      }

      if (credential.user != null) {
        final fbUser = credential.user!;
        final existing = await FirebaseService.getUserProfile(fbUser.uid);
        if (existing != null) {
          _currentUser = existing;
          await FirebaseService.updateUserProfile(
              fbUser.uid, {'last_active': DateTime.now().toIso8601String()});
        } else {
          final newUser = UserModel(
            id: fbUser.uid,
            name: fbUser.displayName ?? '',
            email: fbUser.email ?? '',
            phone: fbUser.phoneNumber ?? '',
            profileImageUrl: fbUser.photoURL,
            gender: '',
            dateOfBirth: DateTime(2000, 1, 1),
            religion: '',
            caste: '',
            motherTongue: '',
            maritalStatus: 'Never Married',
            heightCm: 165,
            education: '',
            occupation: '',
            annualIncome: '',
            city: '',
            state: '',
            country: 'India',
            aboutMe: '',
            createdAt: DateTime.now(),
            lastActive: DateTime.now(),
          );
          await FirebaseService.createUserProfile(newUser);
          _currentUser = newUser;
        }
        _isLoggedIn = true;
        _isLoading = false;
        notifyListeners();
        return true;
      }
    } on FirebaseAuthException catch (e) {
      _error = _getFirebaseErrorMessage(e.code);
    } catch (e) {
      _error = 'Google sign-in failed: ${e.toString()}';
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  // ─── Phone Auth ────────────────────────────────────────────
  Future<void> sendPhoneOtp(String phoneNumber) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    await FirebaseService.verifyPhone(
      phoneNumber: phoneNumber,
      onVerificationCompleted: (credential) async {
        await FirebaseService.auth.signInWithCredential(credential);
      },
      onVerificationFailed: (e) {
        _error = e.message ?? 'Phone verification failed';
        _isLoading = false;
        notifyListeners();
      },
      onCodeSent: (verificationId, _) {
        _verificationId = verificationId;
        _isLoading = false;
        notifyListeners();
      },
      onCodeAutoRetrievalTimeout: (verificationId) {
        _verificationId = verificationId;
      },
    );
  }

  Future<bool> verifyOtp(String otp) async {
    if (_verificationId == null) return false;
    _isLoading = true;
    notifyListeners();

    try {
      final credential =
          await FirebaseService.verifyOtp(_verificationId!, otp);
      if (credential.user != null) {
        await _loadUserProfile(credential.user!.uid);
        _isLoggedIn = true;
        _isLoading = false;
        notifyListeners();
        return true;
      }
    } on FirebaseAuthException catch (e) {
      _error = _getFirebaseErrorMessage(e.code);
    } catch (e) {
      _error = 'Verification failed. Please try again.';
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  // ─── Password Reset ────────────────────────────────────────
  Future<bool> sendPasswordReset(String email) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      await FirebaseService.sendPasswordReset(email);
      _isLoading = false;
      notifyListeners();
      return true;
    } on FirebaseAuthException catch (e) {
      _error = _getFirebaseErrorMessage(e.code);
    } catch (e) {
      _error = 'Something went wrong.';
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  // ─── Logout ────────────────────────────────────────────────
  Future<void> logout() async {
    await FirebaseService.signOut();
    _currentUser = null;
    _isLoggedIn = false;
    notifyListeners();
  }

  // ─── Delete Account ────────────────────────────────────────
  Future<bool> deleteAccount() async {
    _isLoading = true;
    notifyListeners();
    try {
      await FirebaseService.deleteAccount();
      _currentUser = null;
      _isLoggedIn = false;
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = 'Failed to delete account. Please re-authenticate.';
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  String _getFirebaseErrorMessage(String code) {
    switch (code) {
      case 'user-not-found':
        return 'No account found with this email.';
      case 'wrong-password':
      case 'invalid-credential':
        return 'Incorrect email or password.';
      case 'email-already-in-use':
        return 'An account already exists with this email.';
      case 'weak-password':
        return 'Password is too weak.';
      case 'invalid-email':
        return 'Invalid email address.';
      case 'too-many-requests':
        return 'Too many attempts. Please try later.';
      case 'invalid-verification-code':
        return 'Invalid OTP. Please try again.';
      default:
        return 'Something went wrong. Please try again.';
    }
  }
}
