import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import 'config/app_theme.dart';
import 'config/app_localizations.dart';
import 'providers/auth_provider.dart';
import 'providers/profile_provider.dart';
import 'providers/chat_provider.dart';
import 'providers/language_provider.dart';
import 'services/firebase_service.dart';
import 'screens/splash/splash_screen.dart';
import 'screens/onboarding/onboarding_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/register_screen.dart';
import 'screens/main_shell.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await FirebaseService.initialize();
  runApp(const MatrimonyApp());
}

class MatrimonyApp extends StatelessWidget {
  const MatrimonyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(
            create: (_) => AuthProvider()..listenToAuthState()),
        ChangeNotifierProvider(create: (_) => ProfileProvider()),
        ChangeNotifierProvider(create: (_) => ChatProvider()),
        ChangeNotifierProvider(
            create: (_) => LanguageProvider()..loadSavedLanguage()),
      ],
      child: Consumer<LanguageProvider>(
        builder: (context, langProvider, _) {
          return MaterialApp(
            title: 'Matrimony',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.lightTheme,
            locale: langProvider.locale,
            supportedLocales: const [Locale('en'), Locale('ta')],
            localizationsDelegates: const [
              AppLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: const AppNavigator(),
          );
        },
      ),
    );
  }
}

enum AppPhase { splash, onboarding, auth, home }

class AppNavigator extends StatefulWidget {
  const AppNavigator({super.key});

  @override
  State<AppNavigator> createState() => _AppNavigatorState();
}

class _AppNavigatorState extends State<AppNavigator> {
  AppPhase _phase = AppPhase.splash;
  bool _onboardingChecked = false;
  bool _shouldShowOnboarding = false;
  bool _transitioning = false; // guard against re-entry
  int _authPage = 0; // 0=login, 1=register

  @override
  void initState() {
    super.initState();
    _checkOnboarding();
    // Listen to auth changes for login/logout transitions
    context.read<AuthProvider>().addListener(_onAuthChanged);
  }

  @override
  void dispose() {
    context.read<AuthProvider>().removeListener(_onAuthChanged);
    super.dispose();
  }

  Future<void> _checkOnboarding() async {
    final seen = await OnboardingScreen.hasSeenOnboarding();
    _shouldShowOnboarding = !seen;
    _onboardingChecked = true;
  }

  /// Reacts to auth provider changes (login/logout).
  /// Deferred to next frame to avoid calling setState during build.
  void _onAuthChanged() {
    if (_transitioning || !mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _transitioning) return;
      final auth = context.read<AuthProvider>();
      if (!auth.isInitialized) return;

      if (auth.isLoggedIn && _phase == AppPhase.auth) {
        _transitionToHome(auth);
      } else if (!auth.isLoggedIn && _phase == AppPhase.home) {
        setState(() => _phase = AppPhase.auth);
      }
    });
  }

  /// Called when splash animation finishes
  void _onSplashComplete() {
    if (!mounted || _transitioning) return;
    final auth = context.read<AuthProvider>();

    // If auth is still initializing, wait a bit
    if (!auth.isInitialized || !_onboardingChecked) {
      Future.delayed(const Duration(milliseconds: 300), _onSplashComplete);
      return;
    }

    if (auth.isLoggedIn) {
      _transitionToHome(auth);
    } else if (_shouldShowOnboarding) {
      setState(() => _phase = AppPhase.onboarding);
    } else {
      setState(() => _phase = AppPhase.auth);
    }
  }

  Future<void> _transitionToHome(AuthProvider auth) async {
    if (_transitioning) return;
    _transitioning = true;

    // Initialize profile + chat data before showing home
    if (auth.uid != null) {
      final pp = context.read<ProfileProvider>();
      pp.setCurrentUser(auth.uid!);
      pp.loadProfiles();
      context.read<ChatProvider>().startListening(auth.uid!);
    }

    if (mounted) {
      setState(() => _phase = AppPhase.home);
    }
    _transitioning = false;
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 400),
      transitionBuilder: (child, animation) {
        return FadeTransition(opacity: animation, child: child);
      },
      child: _buildPhase(),
    );
  }

  Widget _buildPhase() {
    switch (_phase) {
      case AppPhase.splash:
        return SplashScreen(
          key: const ValueKey('splash'),
          onComplete: _onSplashComplete,
        );

      case AppPhase.onboarding:
        return OnboardingScreen(
          key: const ValueKey('onboarding'),
          onComplete: () => setState(() => _phase = AppPhase.auth),
        );

      case AppPhase.auth:
        return AnimatedSwitcher(
          duration: const Duration(milliseconds: 300),
          child: _authPage == 0
              ? LoginScreen(
                  key: const ValueKey('login'),
                  onRegisterTap: () => setState(() => _authPage = 1),
                  onLoginSuccess: () {},
                )
              : RegisterScreen(
                  key: const ValueKey('register'),
                  onLoginTap: () => setState(() => _authPage = 0),
                  onRegisterSuccess: () {},
                ),
        );

      case AppPhase.home:
        return MainShell(
          key: const ValueKey('home'),
          onLogout: () async {
            context.read<ProfileProvider>().clear();
            context.read<ChatProvider>().clear();
            await context.read<AuthProvider>().logout();
          },
        );
    }
  }
}
