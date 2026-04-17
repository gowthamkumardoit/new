import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';

class RegisterScreen extends StatefulWidget {
  final VoidCallback onLoginTap;
  final VoidCallback onRegisterSuccess;

  const RegisterScreen({
    super.key,
    required this.onLoginTap,
    required this.onRegisterSuccess,
  });

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  String _selectedGender = 'Male';
  bool _obscurePassword = true;
  bool _acceptTerms = false;
  int _currentStep = 0;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handleRegister() async {
    if (!_formKey.currentState!.validate()) return;
    if (!_acceptTerms) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please accept terms and conditions')),
      );
      return;
    }

    final auth = context.read<AuthProvider>();
    final success = await auth.register(
      name: _nameController.text.trim(),
      email: _emailController.text.trim(),
      phone: _phoneController.text.trim(),
      password: _passwordController.text,
      gender: _selectedGender,
    );

    if (success && mounted) {
      widget.onRegisterSuccess();
    } else if (auth.error != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(auth.error!),
          backgroundColor: AppTheme.error,
        ),
      );
    }
  }

  Future<void> _handleGoogleSignIn() async {
    final auth = context.read<AuthProvider>();
    final success = await auth.signInWithGoogle();
    if (!mounted) return;
    if (success) {
      widget.onRegisterSuccess();
    } else if (auth.error != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(auth.error!),
          backgroundColor: AppTheme.error,
          duration: const Duration(seconds: 5),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      body: Stack(
        children: [
          // Background
          Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [
                  Color(0xFF880E4F),
                  AppTheme.primaryColor,
                  Color(0xFFF06292),
                  Color(0xFFF8BBD0),
                ],
              ),
            ),
          ),

          // Decorative elements
          Positioned(
            top: -40,
            left: -40,
            child: Container(
              width: 200,
              height: 200,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withAlpha(15),
              ),
            ),
          ),
          Positioned(
            bottom: -60,
            right: -40,
            child: Container(
              width: 220,
              height: 220,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withAlpha(10),
              ),
            ),
          ),

          // Small floating hearts
          ..._buildFloatingHearts(),

          // Content
          SafeArea(
            child: Column(
              children: [
                // App bar
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Row(
                    children: [
                      IconButton(
                        icon: const Icon(Icons.arrow_back_ios,
                            color: Colors.white),
                        onPressed: widget.onLoginTap,
                      ),
                      const Spacer(),
                      // Step indicator
                      Row(
                        children: List.generate(
                          2,
                          (i) => AnimatedContainer(
                            duration: 300.ms,
                            width: _currentStep == i ? 24 : 8,
                            height: 8,
                            margin: const EdgeInsets.only(left: 6),
                            decoration: BoxDecoration(
                              color: _currentStep == i
                                  ? Colors.white
                                  : Colors.white38,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                    ],
                  ),
                ),

                // Scrollable content
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: 28),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const SizedBox(height: 16),

                          // Header
                          Text(
                            l.get('join_us'),
                            style: GoogleFonts.playfairDisplay(
                              fontSize: 32,
                              fontWeight: FontWeight.bold,
                              color: Colors.white,
                            ),
                          ).animate().fadeIn(duration: 500.ms).slideX(
                              begin: -0.2, end: 0, duration: 500.ms),
                          const SizedBox(height: 6),
                          Text(
                            l.get('join_us_sub'),
                            style: GoogleFonts.poppins(
                              fontSize: 14,
                              color: Colors.white70,
                            ),
                          ).animate().fadeIn(
                              delay: 100.ms, duration: 500.ms),
                          const SizedBox(height: 28),

                          // Form Card
                          Container(
                            padding: const EdgeInsets.all(24),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(24),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withAlpha(40),
                                  blurRadius: 30,
                                  offset: const Offset(0, 15),
                                ),
                              ],
                            ),
                            child: _currentStep == 0
                                ? _buildStep1(l)
                                : _buildStep2(l, auth),
                          )
                              .animate()
                              .fadeIn(delay: 200.ms, duration: 600.ms)
                              .slideY(
                                  begin: 0.15,
                                  end: 0,
                                  delay: 200.ms,
                                  duration: 600.ms),

                          const SizedBox(height: 24),

                          // Login link
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                l.get('already_have_account'),
                                style: const TextStyle(color: Colors.white70),
                              ),
                              GestureDetector(
                                onTap: widget.onLoginTap,
                                child: Text(
                                  l.get('login'),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.bold,
                                    decoration: TextDecoration.underline,
                                    decorationColor: Colors.white,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 30),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep1(AppLocalizations l) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Gender selection with visual cards
        Text(
          l.get('profile_for'),
          style: GoogleFonts.poppins(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: AppTheme.textPrimary,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            _buildGenderCard('Male', Icons.male, l.get('male')),
            const SizedBox(width: 12),
            _buildGenderCard('Female', Icons.female, l.get('female')),
          ],
        ),
        const SizedBox(height: 20),

        // Name
        TextFormField(
          controller: _nameController,
          decoration: InputDecoration(
            labelText: l.get('full_name'),
            prefixIcon:
                const Icon(Icons.person_outline, color: AppTheme.primaryColor),
          ),
          validator: (value) =>
              value == null || value.isEmpty ? 'Please enter your name' : null,
        ),
        const SizedBox(height: 16),

        // Email
        TextFormField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          decoration: InputDecoration(
            labelText: l.get('email'),
            prefixIcon:
                const Icon(Icons.email_outlined, color: AppTheme.primaryColor),
          ),
          validator: (value) {
            if (value == null || value.isEmpty) return 'Please enter email';
            if (!value.contains('@')) return 'Enter a valid email';
            return null;
          },
        ),
        const SizedBox(height: 24),

        // Next button
        _buildGradientButton(
          label: 'Next',
          onPressed: () {
            if (_nameController.text.isNotEmpty &&
                _emailController.text.contains('@')) {
              setState(() => _currentStep = 1);
            } else {
              _formKey.currentState!.validate();
            }
          },
        ),
        const SizedBox(height: 16),

        // Google Sign Up
        _buildGoogleButton(l),
      ],
    );
  }

  Widget _buildStep2(AppLocalizations l, AuthProvider auth) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Back to step 1
        GestureDetector(
          onTap: () => setState(() => _currentStep = 0),
          child: Row(
            children: [
              const Icon(Icons.arrow_back_ios,
                  size: 16, color: AppTheme.primaryColor),
              Text(
                'Back',
                style: TextStyle(
                  color: AppTheme.primaryColor,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Phone
        TextFormField(
          controller: _phoneController,
          keyboardType: TextInputType.phone,
          decoration: InputDecoration(
            labelText: l.get('phone'),
            prefixIcon:
                const Icon(Icons.phone_outlined, color: AppTheme.primaryColor),
            prefixText: '+91 ',
          ),
          validator: (value) {
            if (value == null || value.isEmpty) return 'Enter phone number';
            if (value.length < 10) return 'Enter a valid phone number';
            return null;
          },
        ),
        const SizedBox(height: 16),

        // Password
        TextFormField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          decoration: InputDecoration(
            labelText: l.get('password'),
            prefixIcon:
                const Icon(Icons.lock_outlined, color: AppTheme.primaryColor),
            suffixIcon: IconButton(
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_off_outlined
                    : Icons.visibility_outlined,
                color: AppTheme.textSecondary,
              ),
              onPressed: () =>
                  setState(() => _obscurePassword = !_obscurePassword),
            ),
          ),
          validator: (value) {
            if (value == null || value.isEmpty) return 'Enter a password';
            if (value.length < 6) return 'At least 6 characters';
            return null;
          },
        ),
        const SizedBox(height: 12),

        // Password strength indicator
        if (_passwordController.text.isNotEmpty) _buildPasswordStrength(),
        const SizedBox(height: 8),

        // Terms
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 24,
              height: 24,
              child: Checkbox(
                value: _acceptTerms,
                onChanged: (v) => setState(() => _acceptTerms = v ?? false),
                activeColor: AppTheme.primaryColor,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _acceptTerms = !_acceptTerms),
                child: Text.rich(
                  TextSpan(
                    text: l.get('accept_terms'),
                    style: const TextStyle(fontSize: 12),
                    children: [
                      TextSpan(
                        text: l.get('terms'),
                        style: const TextStyle(
                          color: AppTheme.primaryColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      TextSpan(text: l.get('and')),
                      TextSpan(
                        text: l.get('privacy'),
                        style: const TextStyle(
                          color: AppTheme.primaryColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 24),

        // Register Button
        _buildGradientButton(
          label: l.get('create_account'),
          isLoading: auth.isLoading,
          onPressed: _handleRegister,
        ),
      ],
    );
  }

  Widget _buildGenderCard(String gender, IconData icon, String label) {
    final selected = _selectedGender == gender;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _selectedGender = gender),
        child: AnimatedContainer(
          duration: 300.ms,
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            gradient: selected
                ? const LinearGradient(
                    colors: [AppTheme.primaryColor, Color(0xFFFF5252)])
                : null,
            color: selected ? null : Colors.grey.shade100,
            border: selected
                ? null
                : Border.all(color: Colors.grey.shade300),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: AppTheme.primaryColor.withAlpha(60),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    )
                  ]
                : null,
          ),
          child: Column(
            children: [
              Icon(
                icon,
                size: 32,
                color: selected ? Colors.white : AppTheme.textSecondary,
              ),
              const SizedBox(height: 6),
              Text(
                label,
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: selected ? Colors.white : AppTheme.textPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPasswordStrength() {
    final password = _passwordController.text;
    double strength = 0;
    if (password.length >= 6) strength += 0.25;
    if (password.length >= 8) strength += 0.25;
    if (password.contains(RegExp(r'[A-Z]'))) strength += 0.25;
    if (password.contains(RegExp(r'[0-9!@#$%^&*]'))) strength += 0.25;

    Color color;
    String label;
    if (strength <= 0.25) {
      color = Colors.red;
      label = 'Weak';
    } else if (strength <= 0.5) {
      color = Colors.orange;
      label = 'Fair';
    } else if (strength <= 0.75) {
      color = Colors.amber;
      label = 'Good';
    } else {
      color = AppTheme.success;
      label = 'Strong';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(
            value: strength,
            backgroundColor: Colors.grey.shade200,
            color: color,
            minHeight: 4,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: TextStyle(fontSize: 11, color: color, fontWeight: FontWeight.w500),
        ),
      ],
    );
  }

  Widget _buildGradientButton({
    required String label,
    bool isLoading = false,
    required VoidCallback onPressed,
  }) {
    return Container(
      height: 56,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        gradient: const LinearGradient(
          colors: [AppTheme.primaryColor, Color(0xFFFF5252)],
        ),
        boxShadow: [
          BoxShadow(
            color: AppTheme.primaryColor.withAlpha(100),
            blurRadius: 12,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.transparent,
          shadowColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        child: isLoading
            ? const SizedBox(
                height: 22,
                width: 22,
                child: CircularProgressIndicator(
                  color: Colors.white,
                  strokeWidth: 2.5,
                ),
              )
            : Text(
                label,
                style: GoogleFonts.poppins(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                ),
              ),
      ),
    );
  }

  Widget _buildGoogleButton(AppLocalizations l) {
    return SizedBox(
      height: 52,
      child: OutlinedButton(
        onPressed: _handleGoogleSignIn,
        style: OutlinedButton.styleFrom(
          side: BorderSide(color: Colors.grey.shade300),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              'G',
              style: GoogleFonts.poppins(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: const Color(0xFF4285F4),
              ),
            ),
            const SizedBox(width: 12),
            Text(
              l.get('continue_google'),
              style: GoogleFonts.poppins(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: AppTheme.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildFloatingHearts() {
    final size = MediaQuery.of(context).size;
    return [
      Positioned(
        top: size.height * 0.15,
        left: 30,
        child: Icon(Icons.favorite, color: Colors.white.withAlpha(20), size: 24)
            .animate(onPlay: (c) => c.repeat(reverse: true))
            .moveY(begin: 0, end: -15, duration: 2000.ms)
            .fadeIn(duration: 1000.ms),
      ),
      Positioned(
        top: size.height * 0.22,
        right: 40,
        child: Icon(Icons.favorite, color: Colors.white.withAlpha(15), size: 18)
            .animate(onPlay: (c) => c.repeat(reverse: true))
            .moveY(begin: 0, end: -10, duration: 2500.ms, delay: 500.ms),
      ),
      Positioned(
        top: size.height * 0.1,
        right: size.width * 0.35,
        child: Icon(Icons.favorite, color: Colors.white.withAlpha(12), size: 14)
            .animate(onPlay: (c) => c.repeat(reverse: true))
            .moveY(begin: 0, end: -8, duration: 1800.ms, delay: 300.ms),
      ),
    ];
  }
}
