import 'package:flutter/material.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l.get('about'))),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // Logo header
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 40),
              decoration: const BoxDecoration(
                gradient: LinearGradient(colors: AppTheme.primaryGradient),
              ),
              child: Column(
                children: [
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(25),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.favorite,
                        color: Colors.white, size: 48),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    l.get('about_app'),
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                        ),
                  ),
                  const SizedBox(height: 8),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 40),
                    child: Text(
                      l.get('about_desc'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                          color: Colors.white70, fontSize: 13, height: 1.4),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(30),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      '${l.get('about_version')} 1.0.0',
                      style: const TextStyle(
                          color: Colors.white, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),

            // Stats
            Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  _buildStatCard(
                    context,
                    value: '5M+',
                    label: l.get('about_members'),
                    icon: Icons.people,
                  ),
                  const SizedBox(width: 12),
                  _buildStatCard(
                    context,
                    value: '1.2M+',
                    label: l.get('about_matches'),
                    icon: Icons.favorite,
                  ),
                  const SizedBox(width: 12),
                  _buildStatCard(
                    context,
                    value: '4.6',
                    label: l.get('about_rating'),
                    icon: Icons.star,
                  ),
                ],
              ),
            ),

            // Actions
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  _buildActionTile(
                    context,
                    icon: Icons.star_border,
                    title: l.get('about_rate'),
                    onTap: () {},
                  ),
                  const Divider(indent: 56, height: 1),
                  _buildActionTile(
                    context,
                    icon: Icons.share_outlined,
                    title: l.get('about_share'),
                    onTap: () {},
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Follow Us
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16),
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  Text(
                    l.get('about_follow'),
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _buildSocialIcon(Icons.facebook, 'Facebook'),
                      const SizedBox(width: 20),
                      _buildSocialIcon(Icons.camera_alt, 'Instagram'),
                      const SizedBox(width: 20),
                      _buildSocialIcon(Icons.play_arrow, 'YouTube'),
                      const SizedBox(width: 20),
                      _buildSocialIcon(Icons.alternate_email, 'Twitter'),
                    ],
                  ),
                ],
              ),
            ),

            // Legal links
            const SizedBox(height: 16),
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  _buildActionTile(
                    context,
                    icon: Icons.description_outlined,
                    title: l.get('terms'),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => _LegalPage(
                              title: l.get('terms'),
                              content: _termsContent)),
                    ),
                  ),
                  const Divider(indent: 56, height: 1),
                  _buildActionTile(
                    context,
                    icon: Icons.privacy_tip_outlined,
                    title: l.get('privacy'),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => _LegalPage(
                              title: l.get('privacy'),
                              content: _privacyContent)),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 24),
            Text(
              '© 2024 Matrimony. All rights reserved.',
              style: TextStyle(
                fontSize: 12,
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(
    BuildContext context, {
    required String value,
    required String label,
    required IconData icon,
  }) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(10),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          children: [
            Icon(icon, color: AppTheme.accent, size: 24),
            const SizedBox(height: 8),
            Text(
              value,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppTheme.primaryColor,
                  ),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required VoidCallback onTap,
  }) {
    return ListTile(
      leading: Icon(icon, color: AppTheme.primaryColor),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      trailing:
          const Icon(Icons.chevron_right, color: AppTheme.textSecondary),
      onTap: onTap,
    );
  }

  Widget _buildSocialIcon(IconData icon, String label) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppTheme.primaryLight.withAlpha(80),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: AppTheme.primaryColor, size: 22),
        ),
        const SizedBox(height: 4),
        Text(label,
            style: TextStyle(fontSize: 10, color: AppTheme.textSecondary)),
      ],
    );
  }

  static const String _termsContent = '''
Terms and Conditions

Last updated: January 2024

1. ACCEPTANCE OF TERMS
By accessing and using the Matrimony application, you accept and agree to be bound by these Terms and Conditions.

2. ELIGIBILITY
You must be at least 18 years of age and legally eligible for marriage under the laws of India to use this service. By registering, you confirm that all information provided is accurate and truthful.

3. USER ACCOUNTS
You are responsible for maintaining the confidentiality of your account credentials. You agree to provide accurate, current, and complete information during registration and keep your profile updated.

4. ACCEPTABLE USE
You agree not to:
- Provide false or misleading information
- Use the platform for purposes other than matrimony
- Harass, abuse, or threaten other users
- Upload inappropriate, offensive, or copyrighted content
- Create multiple accounts
- Scrape or collect user data

5. PREMIUM SERVICES
Premium subscriptions are billed as per the selected plan. Prices are subject to change. Refunds are processed as per our refund policy within 7 days of purchase.

6. PRIVACY
Your use of the platform is also governed by our Privacy Policy. We collect and process personal data as described therein.

7. PROFILE VERIFICATION
While we strive to verify profiles, we do not guarantee the accuracy of information provided by users. Exercise caution when sharing personal information.

8. LIMITATION OF LIABILITY
Matrimony is a platform to connect individuals. We are not responsible for the conduct of any user on or off the platform. We do not guarantee successful matches.

9. TERMINATION
We reserve the right to suspend or terminate accounts that violate these terms without prior notice.

10. CONTACT
For questions about these terms, email us at legal@matrimony.com
''';

  static const String _privacyContent = '''
Privacy Policy

Last updated: January 2024

1. INFORMATION WE COLLECT
- Personal details: name, date of birth, gender, religion, education, occupation
- Contact information: email, phone number
- Photos uploaded to your profile
- Device information and usage analytics
- Location data (with your permission)

2. HOW WE USE YOUR DATA
- To create and manage your profile
- To match you with compatible profiles
- To communicate important updates
- To improve our services
- To ensure platform safety and prevent fraud

3. DATA SHARING
We do not sell your personal data. Information is shared only:
- With other users as part of your visible profile
- With service providers who assist our operations
- When required by law or legal processes
- With your explicit consent

4. PHOTO PRIVACY
You control who can see your photos through Privacy Settings. Options include Everyone, Matches Only, or Nobody.

5. DATA SECURITY
We use industry-standard encryption (SSL/TLS) to protect data transmission. Personal data is stored in secure servers with restricted access.

6. DATA RETENTION
Your data is retained as long as your account is active. Upon account deletion, personal data is permanently removed within 30 days.

7. YOUR RIGHTS
You have the right to:
- Access your personal data
- Correct inaccurate data
- Delete your account and data
- Control your privacy settings
- Opt out of marketing communications

8. COOKIES AND ANALYTICS
We use analytics to improve user experience. You can manage preferences in your device settings.

9. CHILDREN'S PRIVACY
Our service is not intended for individuals under 18 years of age.

10. CONTACT
For privacy concerns, email us at privacy@matrimony.com
''';
}

class _LegalPage extends StatelessWidget {
  final String title;
  final String content;

  const _LegalPage({required this.title, required this.content});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Text(
          content,
          style: Theme.of(context)
              .textTheme
              .bodyMedium
              ?.copyWith(height: 1.6, color: AppTheme.textSecondary),
        ),
      ),
    );
  }
}
