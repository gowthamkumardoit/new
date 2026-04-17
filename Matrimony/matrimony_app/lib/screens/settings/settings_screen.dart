import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../subscription/subscription_screen.dart';
import 'edit_profile_screen.dart';
import 'partner_preferences_screen.dart';
import 'notification_settings_screen.dart';
import 'privacy_settings_screen.dart';
import 'verify_profile_screen.dart';
import 'help_faq_screen.dart';
import 'about_screen.dart';

class SettingsScreen extends StatelessWidget {
  final VoidCallback onLogout;

  const SettingsScreen({super.key, required this.onLogout});

  void _push(BuildContext context, Widget screen) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.get('profile_settings')),
      ),
      body: Consumer<AuthProvider>(
        builder: (context, auth, _) {
          final user = auth.currentUser;

          return SingleChildScrollView(
            child: Column(
              children: [
                // Profile Header
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(24),
                  color: Colors.white,
                  child: Column(
                    children: [
                      Stack(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(50),
                            child: CachedNetworkImage(
                              imageUrl: user?.profileImageUrl ?? '',
                              width: 100,
                              height: 100,
                              fit: BoxFit.cover,
                              errorWidget: (_, __, ___) => CircleAvatar(
                                radius: 50,
                                backgroundColor: Colors.grey.shade200,
                                child: const Icon(Icons.person, size: 40),
                              ),
                            ),
                          ),
                          Positioned(
                            bottom: 0,
                            right: 0,
                            child: GestureDetector(
                              onTap: () =>
                                  _push(context, const EditProfileScreen()),
                              child: Container(
                                padding: const EdgeInsets.all(6),
                                decoration: BoxDecoration(
                                  color: AppTheme.primaryColor,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                      color: Colors.white, width: 2),
                                ),
                                child: const Icon(Icons.camera_alt,
                                    color: Colors.white, size: 16),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Text(
                        user?.name ?? 'User',
                        style:
                            Theme.of(context).textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.bold,
                                ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        user?.email ?? '',
                        style:
                            Theme.of(context).textTheme.bodyMedium?.copyWith(
                                  color: AppTheme.textSecondary,
                                ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 16, vertical: 8),
                        decoration: BoxDecoration(
                          color: AppTheme.primaryLight.withAlpha(77),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                value: 0.75,
                                strokeWidth: 2,
                                color: AppTheme.primaryColor,
                                backgroundColor: Colors.grey.shade300,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '75% ${l.get('profile_complete')}',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),

                // Account
                _buildSection(
                  context,
                  title: l.get('account'),
                  items: [
                    _MenuItem(
                      icon: Icons.person_outline,
                      title: l.get('edit_profile'),
                      onTap: () =>
                          _push(context, const EditProfileScreen()),
                    ),
                    _MenuItem(
                      icon: Icons.workspace_premium,
                      title: l.get('subscription_plans'),
                      subtitle:
                          user?.subscriptionPlan.toUpperCase() ?? 'FREE',
                      onTap: () =>
                          _push(context, const SubscriptionScreen()),
                    ),
                    _MenuItem(
                      icon: Icons.verified_user_outlined,
                      title: l.get('verify_profile'),
                      subtitle: user?.isVerified == true
                          ? l.get('verified')
                          : l.get('not_verified'),
                      onTap: () =>
                          _push(context, const VerifyProfileScreen()),
                    ),
                  ],
                ),

                // Preferences
                _buildSection(
                  context,
                  title: l.get('preferences'),
                  items: [
                    _MenuItem(
                      icon: Icons.tune,
                      title: l.get('partner_preferences'),
                      onTap: () => _push(
                          context, const PartnerPreferencesScreen()),
                    ),
                    _MenuItem(
                      icon: Icons.notifications_outlined,
                      title: l.get('notifications'),
                      onTap: () => _push(
                          context, const NotificationSettingsScreen()),
                    ),
                    _MenuItem(
                      icon: Icons.lock_outline,
                      title: l.get('privacy_settings'),
                      onTap: () =>
                          _push(context, const PrivacySettingsScreen()),
                    ),
                  ],
                ),

                // Language
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: Colors.white,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                        child: Text(
                          l.get('language'),
                          style: Theme.of(context)
                              .textTheme
                              .titleSmall
                              ?.copyWith(
                                fontWeight: FontWeight.w600,
                                color: AppTheme.textSecondary,
                              ),
                        ),
                      ),
                      Consumer<LanguageProvider>(
                        builder: (context, langProvider, _) {
                          return Column(
                            children: [
                              _buildLanguageOption(
                                context,
                                label: l.get('english'),
                                value: 'en',
                                groupValue:
                                    langProvider.locale.languageCode,
                                onTap: () =>
                                    langProvider.setLanguage('en'),
                              ),
                              _buildLanguageOption(
                                context,
                                label: l.get('tamil'),
                                value: 'ta',
                                groupValue:
                                    langProvider.locale.languageCode,
                                onTap: () =>
                                    langProvider.setLanguage('ta'),
                              ),
                            ],
                          );
                        },
                      ),
                    ],
                  ),
                ),

                // Support
                _buildSection(
                  context,
                  title: l.get('support'),
                  items: [
                    _MenuItem(
                      icon: Icons.help_outline,
                      title: l.get('help_faq'),
                      onTap: () =>
                          _push(context, const HelpFaqScreen()),
                    ),
                    _MenuItem(
                      icon: Icons.info_outline,
                      title: l.get('about'),
                      onTap: () =>
                          _push(context, const AboutScreen()),
                    ),
                  ],
                ),

                // Logout
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () {
                        showDialog(
                          context: context,
                          builder: (_) => AlertDialog(
                            title: Text(l.get('logout')),
                            content: Text(l.get('logout_confirm')),
                            actions: [
                              TextButton(
                                onPressed: () => Navigator.pop(context),
                                child: Text(l.get('cancel')),
                              ),
                              TextButton(
                                onPressed: () {
                                  Navigator.pop(context);
                                  auth.logout();
                                  onLogout();
                                },
                                child: Text(l.get('logout'),
                                    style: const TextStyle(
                                        color: AppTheme.error)),
                              ),
                            ],
                          ),
                        );
                      },
                      icon:
                          const Icon(Icons.logout, color: AppTheme.error),
                      label: Text(l.get('logout'),
                          style:
                              const TextStyle(color: AppTheme.error)),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppTheme.error),
                        padding:
                            const EdgeInsets.symmetric(vertical: 14),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildLanguageOption(
    BuildContext context, {
    required String label,
    required String value,
    required String groupValue,
    required VoidCallback onTap,
  }) {
    final selected = value == groupValue;
    return ListTile(
      leading: const Icon(Icons.language, color: AppTheme.primaryColor),
      title: Text(label),
      trailing: Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: selected ? AppTheme.primaryColor : Colors.grey.shade400,
            width: 2,
          ),
        ),
        child: selected
            ? Center(
                child: Container(
                  width: 12,
                  height: 12,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppTheme.primaryColor,
                  ),
                ),
              )
            : null,
      ),
      onTap: onTap,
    );
  }

  Widget _buildSection(
    BuildContext context, {
    required String title,
    required List<_MenuItem> items,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      color: Colors.white,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
            child: Text(
              title,
              style: Theme.of(context).textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textSecondary,
                  ),
            ),
          ),
          ...items.map(
            (item) => ListTile(
              leading: Icon(item.icon, color: AppTheme.primaryColor),
              title: Text(item.title),
              subtitle:
                  item.subtitle != null ? Text(item.subtitle!) : null,
              trailing: const Icon(Icons.chevron_right,
                  color: AppTheme.textSecondary),
              onTap: item.onTap,
            ),
          ),
        ],
      ),
    );
  }
}

class _MenuItem {
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;

  _MenuItem({
    required this.icon,
    required this.title,
    this.subtitle,
    required this.onTap,
  });
}
