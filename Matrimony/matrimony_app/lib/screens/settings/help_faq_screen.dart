import 'package:flutter/material.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';

class HelpFaqScreen extends StatelessWidget {
  const HelpFaqScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l.get('help_faq'))),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: Text(
              l.get('faq_subtitle'),
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: AppTheme.textSecondary),
            ),
          ),

          // General
          _buildFaqSection(
            context,
            title: l.get('faq_general'),
            icon: Icons.help_outline,
            faqs: [
              _Faq(
                'What is Matrimony?',
                'Matrimony is a trusted matrimonial platform that helps individuals and families find the perfect life partner. We connect verified profiles based on preferences, values, and compatibility.',
              ),
              _Faq(
                'Is registration free?',
                'Yes, registration is completely free. You can create your profile, browse matches, and send limited interests at no cost. Premium plans unlock additional features like chat, contact details, and advanced search.',
              ),
              _Faq(
                'How do I get started?',
                'Simply create an account using your email, phone, or Google account. Complete your profile with accurate information, upload your photos, and start browsing matches right away.',
              ),
            ],
          ),

          // Account & Profile
          _buildFaqSection(
            context,
            title: l.get('faq_account'),
            icon: Icons.person_outline,
            faqs: [
              _Faq(
                'How do I edit my profile?',
                'Go to Profile & Settings > Edit Profile. You can update your personal details, photos, education, career, and other information anytime.',
              ),
              _Faq(
                'How do I get my profile verified?',
                'Navigate to Profile & Settings > Verify Profile. Upload your government ID, take a selfie for photo verification, and optionally submit education and income documents. Verified profiles get 3x more responses.',
              ),
              _Faq(
                'Can I hide my profile temporarily?',
                'Yes. Go to Privacy Settings and enable "Hide Profile". Your profile will be hidden from search results but your existing matches and conversations will remain active.',
              ),
              _Faq(
                'How do I delete my account?',
                'Go to Privacy Settings > Delete Account. Please note that this action is permanent and cannot be undone. All your data, matches, and conversations will be deleted.',
              ),
            ],
          ),

          // Matching & Interests
          _buildFaqSection(
            context,
            title: l.get('faq_matching'),
            icon: Icons.favorite_border,
            faqs: [
              _Faq(
                'How does matching work?',
                'We match profiles based on your partner preferences — age, religion, education, location, and other criteria. You can also browse all profiles and send interests manually.',
              ),
              _Faq(
                'What happens when I send an interest?',
                'The other person receives a notification. They can accept, decline, or shortlist your profile. If they accept, you can start chatting (with a premium plan).',
              ),
              _Faq(
                'How many interests can I send per day?',
                'Free users can send up to 5 interests per day. Silver, Gold, and Platinum members can send unlimited interests.',
              ),
              _Faq(
                'What is shortlisting?',
                'Shortlisting lets you save profiles you are interested in for later review. The other person will be notified based on your privacy settings.',
              ),
            ],
          ),

          // Subscription & Payments
          _buildFaqSection(
            context,
            title: l.get('faq_subscription'),
            icon: Icons.workspace_premium,
            faqs: [
              _Faq(
                'What are the subscription plans?',
                'We offer Free, Silver (₹999/3 months), Gold (₹2,499/6 months), and Platinum (₹4,999/12 months) plans. Each tier unlocks more features for a better matchmaking experience.',
              ),
              _Faq(
                'How do I upgrade my plan?',
                'Go to Profile & Settings > Subscription Plans, choose your preferred plan, and complete the payment. Your premium features will be activated instantly.',
              ),
              _Faq(
                'Can I get a refund?',
                'Refunds are processed as per our refund policy. Please contact our support team within 7 days of purchase for eligible refund requests.',
              ),
            ],
          ),

          // Safety & Privacy
          _buildFaqSection(
            context,
            title: l.get('faq_safety'),
            icon: Icons.security,
            faqs: [
              _Faq(
                'Is my data safe?',
                'Yes. We use industry-standard encryption to protect your data. Your personal information is never shared without your consent. Read our Privacy Policy for details.',
              ),
              _Faq(
                'How do I report a fake profile?',
                'On any profile page, tap the menu icon and select "Report Profile". Our team reviews every report and takes action within 24 hours.',
              ),
              _Faq(
                'How do I block someone?',
                'Visit their profile, tap the menu icon, and select "Block". Blocked users cannot view your profile, send interests, or message you.',
              ),
            ],
          ),

          const Divider(indent: 20, endIndent: 20, height: 32),

          // Contact Support
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
            child: Text(
              l.get('contact_support'),
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
            ),
          ),

          _buildContactTile(
            context,
            icon: Icons.email_outlined,
            title: l.get('contact_email'),
            subtitle: 'support@matrimony.com',
            onTap: () {},
          ),
          _buildContactTile(
            context,
            icon: Icons.phone_outlined,
            title: l.get('contact_phone'),
            subtitle: '+91 1800-123-4567',
            onTap: () {},
          ),
          _buildContactTile(
            context,
            icon: Icons.chat_outlined,
            title: l.get('contact_chat'),
            subtitle: 'Available 9 AM - 9 PM',
            onTap: () {},
          ),

          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _buildFaqSection(
    BuildContext context, {
    required String title,
    required IconData icon,
    required List<_Faq> faqs,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
          child: Row(
            children: [
              Icon(icon, size: 20, color: AppTheme.primaryColor),
              const SizedBox(width: 8),
              Text(
                title,
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppTheme.primaryColor,
                    ),
              ),
            ],
          ),
        ),
        ...faqs.map((faq) => _buildFaqTile(context, faq)),
      ],
    );
  }

  Widget _buildFaqTile(BuildContext context, _Faq faq) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 3),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
      ),
      child: ExpansionTile(
        tilePadding: const EdgeInsets.symmetric(horizontal: 16),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        title: Text(
          faq.question,
          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
        ),
        children: [
          Text(
            faq.answer,
            style: TextStyle(
              fontSize: 13,
              color: AppTheme.textSecondary,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return ListTile(
      leading: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: AppTheme.primaryLight.withAlpha(80),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: AppTheme.primaryColor, size: 22),
      ),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      subtitle: Text(subtitle,
          style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
      trailing:
          const Icon(Icons.chevron_right, color: AppTheme.textSecondary),
      onTap: onTap,
    );
  }
}

class _Faq {
  final String question;
  final String answer;
  const _Faq(this.question, this.answer);
}
