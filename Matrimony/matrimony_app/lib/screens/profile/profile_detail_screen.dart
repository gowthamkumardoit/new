import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';
import '../../providers/chat_provider.dart';
import '../../providers/profile_provider.dart';
import '../../utils/profile_l10n.dart';
import '../chat/chat_detail_screen.dart';

class ProfileDetailScreen extends StatelessWidget {
  final String profileId;

  const ProfileDetailScreen({super.key, required this.profileId});

  String _t(String value, String lang) => ProfileL10n.get(value, lang);

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final lang = l.locale.languageCode;

    return Consumer<ProfileProvider>(
      builder: (context, profileProvider, _) {
        final profile = profileProvider.getProfileById(profileId);
        if (profile == null) {
          return Scaffold(
            appBar: AppBar(),
            body: const Center(child: Text('Profile not found')),
          );
        }

        final isShortlisted =
            profileProvider.shortlistedIds.contains(profile.id);
        final interestSent =
            profileProvider.sentInterestIds.contains(profile.id);

        return Scaffold(
          body: CustomScrollView(
            slivers: [
              SliverAppBar(
                expandedHeight: 400,
                pinned: true,
                flexibleSpace: FlexibleSpaceBar(
                  background: CachedNetworkImage(
                    imageUrl: profile.profileImageUrl ?? '',
                    fit: BoxFit.cover,
                    errorWidget: (_, __, ___) => Container(
                      color: Colors.grey.shade200,
                      child: const Icon(Icons.person, size: 80),
                    ),
                  ),
                ),
                actions: [
                  IconButton(
                    icon: Icon(
                      isShortlisted ? Icons.bookmark : Icons.bookmark_border,
                      color: Colors.white,
                    ),
                    onPressed: () =>
                        profileProvider.toggleShortlist(profile.id),
                  ),
                  IconButton(
                    icon: const Icon(Icons.share, color: Colors.white),
                    onPressed: () {},
                  ),
                ],
              ),

              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Name & Age
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Flexible(
                                      child: Text(
                                        profile.name,
                                        style: Theme.of(context)
                                            .textTheme
                                            .headlineSmall
                                            ?.copyWith(
                                                fontWeight: FontWeight.bold),
                                      ),
                                    ),
                                    if (profile.isVerified) ...[
                                      const SizedBox(width: 8),
                                      const Icon(Icons.verified,
                                          color: AppTheme.success, size: 22),
                                    ],
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${profile.age} years | ${profile.heightDisplay}',
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodyLarge
                                      ?.copyWith(
                                          color: AppTheme.textSecondary),
                                ),
                              ],
                            ),
                          ),
                          if (profile.isPremium)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    AppTheme.gold,
                                    AppTheme.gold.withAlpha(200),
                                  ],
                                ),
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.star,
                                      color: Colors.white, size: 16),
                                  const SizedBox(width: 4),
                                  Text(l.get('premium'),
                                      style: const TextStyle(
                                          color: Colors.white,
                                          fontWeight: FontWeight.w600,
                                          fontSize: 13)),
                                ],
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 20),

                      // About Me
                      _buildSection(
                        context,
                        title: l.get('about_me'),
                        icon: Icons.person_outline,
                        child: Text(
                          ProfileL10n.getAboutMe(
                              profile.id, profile.aboutMe, lang),
                          style: Theme.of(context)
                              .textTheme
                              .bodyMedium
                              ?.copyWith(height: 1.5),
                        ),
                      ),

                      // Basic Details
                      _buildSection(
                        context,
                        title: l.get('basic_details'),
                        icon: Icons.info_outline,
                        child: Column(
                          children: [
                            _buildDetailRow(context, l.get('religion'),
                                _t(profile.religion, lang)),
                            _buildDetailRow(context, l.get('caste'),
                                _t(profile.caste, lang)),
                            _buildDetailRow(context, l.get('mother_tongue'),
                                _t(profile.motherTongue, lang)),
                            _buildDetailRow(context, l.get('marital_status'),
                                _t(profile.maritalStatus, lang)),
                            _buildDetailRow(context, l.get('height'),
                                profile.heightDisplay),
                          ],
                        ),
                      ),

                      // Education & Career
                      _buildSection(
                        context,
                        title: l.get('education_career'),
                        icon: Icons.school_outlined,
                        child: Column(
                          children: [
                            _buildDetailRow(context, l.get('education'),
                                _t(profile.education, lang)),
                            _buildDetailRow(context, l.get('occupation'),
                                _t(profile.occupation, lang)),
                            _buildDetailRow(context, l.get('annual_income'),
                                _t(profile.annualIncome, lang)),
                          ],
                        ),
                      ),

                      // Location
                      _buildSection(
                        context,
                        title: l.get('location'),
                        icon: Icons.location_on_outlined,
                        child: Column(
                          children: [
                            _buildDetailRow(context, l.get('city'),
                                _t(profile.city, lang)),
                            _buildDetailRow(context, l.get('state'),
                                _t(profile.state, lang)),
                            _buildDetailRow(context, l.get('country'),
                                _t(profile.country, lang)),
                          ],
                        ),
                      ),

                      const SizedBox(height: 100),
                    ],
                  ),
                ),
              ),
            ],
          ),
          bottomNavigationBar: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withAlpha(13),
                  blurRadius: 10,
                  offset: const Offset(0, -2),
                ),
              ],
            ),
            child: SafeArea(
              child: Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        final auth = context.read<AuthProvider>();
                        final chat = context.read<ChatProvider>();
                        if (auth.currentUser == null) return;

                        final threadId = await chat.startChat(
                          otherUid: profile.id,
                          otherUserName: profile.name,
                          currentUserName: auth.currentUser!.name,
                          otherUserImage: profile.profileImageUrl,
                          currentUserImage: auth.currentUser!.profileImageUrl,
                        );

                        if (context.mounted) {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => ChatDetailScreen(
                                threadId: threadId,
                                otherUserName: profile.name,
                                otherUserImage: profile.profileImageUrl,
                              ),
                            ),
                          );
                        }
                      },
                      icon: const Icon(Icons.chat_bubble_outline),
                      label: Text(l.get('chat')),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton.icon(
                      onPressed: interestSent
                          ? null
                          : () {
                              profileProvider.sendInterest(profile.id);
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                      '${l.get('interest_sent')} - ${profile.name}'),
                                  backgroundColor: AppTheme.success,
                                ),
                              );
                            },
                      icon: Icon(interestSent
                          ? Icons.check_circle
                          : Icons.favorite),
                      label: Text(interestSent
                          ? l.get('interest_sent')
                          : l.get('send_interest')),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildSection(
    BuildContext context, {
    required String title,
    required IconData icon,
    required Widget child,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 20, color: AppTheme.primaryColor),
              const SizedBox(width: 8),
              Text(
                title,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          child,
          const Divider(height: 24),
        ],
      ),
    );
  }

  Widget _buildDetailRow(BuildContext context, String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: AppTheme.textSecondary,
                  ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w500,
                  ),
            ),
          ),
        ],
      ),
    );
  }
}
