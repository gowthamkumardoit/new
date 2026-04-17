import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:smooth_page_indicator/smooth_page_indicator.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';

class OnboardingScreen extends StatefulWidget {
  final VoidCallback onComplete;

  const OnboardingScreen({super.key, required this.onComplete});

  static const _kOnboardingKey = 'onboarding_seen';

  static Future<bool> hasSeenOnboarding() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_kOnboardingKey) ?? false;
  }

  static Future<void> markSeen() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_kOnboardingKey, true);
  }

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _controller = PageController();
  int _currentPage = 0;

  Future<void> _completeOnboarding() async {
    await OnboardingScreen.markSeen();
    widget.onComplete();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final pages = _getPages(l);

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: AppTheme.splashGradient,
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              // Skip button
              Align(
                alignment: Alignment.topRight,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: TextButton(
                    onPressed: _completeOnboarding,
                    child: Text(
                      _currentPage == pages.length - 1 ? '' : 'Skip',
                      style: const TextStyle(
                        color: Colors.white54,
                        fontSize: 15,
                      ),
                    ),
                  ),
                ),
              ),

              // Pages
              Expanded(
                child: PageView.builder(
                  controller: _controller,
                  itemCount: pages.length,
                  onPageChanged: (i) => setState(() => _currentPage = i),
                  itemBuilder: (context, index) {
                    final page = pages[index];
                    return _OnboardingPage(
                      key: ValueKey(index),
                      imagePath: page.imagePath,
                      icon: page.icon,
                      title: page.title,
                      subtitle: page.subtitle,
                      accentColor: page.accentColor,
                    );
                  },
                ),
              ),

              // Indicator + button
              Padding(
                padding: const EdgeInsets.fromLTRB(32, 0, 32, 40),
                child: Row(
                  children: [
                    // Page indicator
                    SmoothPageIndicator(
                      controller: _controller,
                      count: pages.length,
                      effect: ExpandingDotsEffect(
                        activeDotColor: AppTheme.accent,
                        dotColor: Colors.white24,
                        dotHeight: 8,
                        dotWidth: 8,
                        expansionFactor: 3,
                        spacing: 6,
                      ),
                    ),

                    const Spacer(),

                    // Next / Get Started
                    _currentPage == pages.length - 1
                        ? _buildGetStartedButton()
                        : _buildNextButton(),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNextButton() {
    return GestureDetector(
      onTap: () {
        _controller.nextPage(
          duration: const Duration(milliseconds: 400),
          curve: Curves.easeInOut,
        );
      },
      child: Container(
        width: 56,
        height: 56,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: LinearGradient(
            colors: [AppTheme.accent, AppTheme.accent.withAlpha(200)],
          ),
          boxShadow: [
            BoxShadow(
              color: AppTheme.accent.withAlpha(80),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: const Icon(Icons.arrow_forward, color: Colors.white, size: 24),
      ),
    ).animate().scale(
          begin: const Offset(0.8, 0.8),
          end: const Offset(1, 1),
          duration: 300.ms,
        );
  }

  Widget _buildGetStartedButton() {
    return GestureDetector(
      onTap: _completeOnboarding,
      child: Container(
        height: 52,
        padding: const EdgeInsets.symmetric(horizontal: 28),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(26),
          gradient: LinearGradient(
            colors: [AppTheme.accent, AppTheme.accent.withAlpha(200)],
          ),
          boxShadow: [
            BoxShadow(
              color: AppTheme.accent.withAlpha(80),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Get Started',
              style: GoogleFonts.poppins(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(width: 8),
            const Icon(Icons.arrow_forward, color: Colors.white, size: 20),
          ],
        ),
      ),
    )
        .animate()
        .fadeIn(duration: 400.ms)
        .slideX(begin: 0.2, end: 0, duration: 400.ms);
  }

  List<_PageData> _getPages(AppLocalizations l) {
    return [
      _PageData(
        imagePath: 'assets/images/onboard_discover.png',
        icon: Icons.search,
        title: l.locale.languageCode == 'ta'
            ? 'சுயவிவரங்களை கண்டறியுங்கள்'
            : 'Discover Profiles',
        subtitle: l.locale.languageCode == 'ta'
            ? 'உங்கள் விருப்பங்களின் அடிப்படையில் ஆயிரக்கணக்கான சரிபார்க்கப்பட்ட சுயவிவரங்களை உலாவுங்கள்'
            : 'Browse thousands of verified profiles matched to your preferences, religion, and community',
        accentColor: AppTheme.accent,
      ),
      _PageData(
        imagePath: 'assets/images/onboard_match.png',
        icon: Icons.favorite,
        title: l.locale.languageCode == 'ta'
            ? 'உங்கள் பொருத்தத்தை கண்டறியுங்கள்'
            : 'Find Your Match',
        subtitle: l.locale.languageCode == 'ta'
            ? 'ஆர்வங்களை அனுப்புங்கள், குறுக்குப்பட்டியலிடுங்கள், மற்றும் நம்பிக்கையான இணைப்புகளை உருவாக்குங்கள்'
            : 'Send interests, shortlist favorites, and build meaningful connections with compatible matches',
        accentColor: const Color(0xFFFFB300),
      ),
      _PageData(
        imagePath: 'assets/images/onboard_connect.png',
        icon: Icons.chat_bubble,
        title: l.locale.languageCode == 'ta'
            ? 'இணைந்து உரையாடுங்கள்'
            : 'Connect & Chat',
        subtitle: l.locale.languageCode == 'ta'
            ? 'உங்கள் பொருத்தங்களுடன் நேரடியாக அரட்டை அடிக்கவும், அழைக்கவும், சந்திக்கவும்'
            : 'Chat directly with your matches, make calls, and take the first step towards your happily ever after',
        accentColor: const Color(0xFF00BFA5),
      ),
    ];
  }
}

class _PageData {
  final String imagePath;
  final IconData icon;
  final String title;
  final String subtitle;
  final Color accentColor;

  const _PageData({
    required this.imagePath,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accentColor,
  });
}

class _OnboardingPage extends StatelessWidget {
  final String imagePath;
  final IconData icon;
  final String title;
  final String subtitle;
  final Color accentColor;

  const _OnboardingPage({
    super.key,
    required this.imagePath,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 32),
      child: Column(
        children: [
          const Spacer(),

          // Image with glow
          Stack(
            alignment: Alignment.center,
            children: [
              // Glow
              Container(
                width: 260,
                height: 260,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      accentColor.withAlpha(40),
                      accentColor.withAlpha(0),
                    ],
                  ),
                ),
              ),
              // Image
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: Image.asset(
                  imagePath,
                  width: 220,
                  height: 220,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) => Container(
                    width: 220,
                    height: 220,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: accentColor.withAlpha(30),
                    ),
                    child: Icon(icon, size: 80, color: accentColor),
                  ),
                ),
              ).animate().fadeIn(duration: 500.ms).scale(
                    begin: const Offset(0.8, 0.8),
                    end: const Offset(1, 1),
                    duration: 500.ms,
                    curve: Curves.easeOut,
                  ),
            ],
          ),

          const SizedBox(height: 48),

          // Title
          Text(
            title,
            textAlign: TextAlign.center,
            style: GoogleFonts.playfairDisplay(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: Colors.white,
              height: 1.2,
            ),
          ).animate().fadeIn(delay: 200.ms, duration: 500.ms).slideY(
                begin: 0.2,
                end: 0,
                delay: 200.ms,
                duration: 500.ms,
              ),

          const SizedBox(height: 16),

          // Subtitle
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: GoogleFonts.poppins(
              fontSize: 15,
              color: Colors.white60,
              height: 1.5,
            ),
          ).animate().fadeIn(delay: 400.ms, duration: 500.ms),

          const Spacer(),
        ],
      ),
    );
  }
}
