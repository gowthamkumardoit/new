import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../models/user_model.dart';
import '../../providers/profile_provider.dart';
import '../../utils/profile_l10n.dart';
import '../profile/profile_detail_screen.dart';

class MatchesScreen extends StatelessWidget {
  const MatchesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text(l.get('matches')),
          bottom: TabBar(
            labelColor: AppTheme.primaryColor,
            unselectedLabelColor: AppTheme.textSecondary,
            indicatorColor: AppTheme.primaryColor,
            tabs: [
              Tab(text: l.get('received')),
              Tab(text: l.get('sent')),
              Tab(text: l.get('shortlisted')),
            ],
          ),
        ),
        body: Consumer<ProfileProvider>(
          builder: (context, provider, _) {
            return TabBarView(
              children: [
                _buildReceivedTab(context, provider, l),
                _buildSentTab(context, provider, l),
                _buildShortlistedTab(context, provider, l),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildReceivedTab(
      BuildContext context, ProfileProvider provider, AppLocalizations l) {
    final profiles = provider.receivedInterestProfiles;
    if (profiles.isEmpty) {
      return _buildEmptyState(
        context,
        icon: Icons.inbox_outlined,
        title: l.get('no_interests_received'),
        subtitle: l.get('complete_profile_hint'),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: profiles.length,
      itemBuilder: (context, index) {
        final profile = profiles[index];
        return _buildInterestCard(
          context,
          profile: profile,
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                icon: const Icon(Icons.close, color: AppTheme.error),
                onPressed: () => provider.rejectInterest(profile.id),
              ),
              IconButton(
                icon: const Icon(Icons.check_circle, color: AppTheme.success),
                onPressed: () {
                  provider.acceptInterest(profile.id);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content:
                          Text('${l.get('accepted')} ${profile.name}'),
                      backgroundColor: AppTheme.success,
                    ),
                  );
                },
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildSentTab(
      BuildContext context, ProfileProvider provider, AppLocalizations l) {
    final profiles = provider.sentInterestProfiles;
    if (profiles.isEmpty) {
      return _buildEmptyState(
        context,
        icon: Icons.send_outlined,
        title: l.get('no_interests_sent'),
        subtitle: l.get('browse_hint'),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: profiles.length,
      itemBuilder: (context, index) {
        final profile = profiles[index];
        return _buildInterestCard(
          context,
          profile: profile,
          trailing: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.orange.shade50,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              l.get('pending'),
              style: TextStyle(
                color: Colors.orange.shade700,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildShortlistedTab(
      BuildContext context, ProfileProvider provider, AppLocalizations l) {
    final profiles = provider.shortlistedProfiles;
    if (profiles.isEmpty) {
      return _buildEmptyState(
        context,
        icon: Icons.bookmark_outline,
        title: l.get('no_shortlisted'),
        subtitle: l.get('bookmark_hint'),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: profiles.length,
      itemBuilder: (context, index) {
        final profile = profiles[index];
        return _buildInterestCard(
          context,
          profile: profile,
          trailing: IconButton(
            icon: const Icon(Icons.bookmark, color: AppTheme.primaryColor),
            onPressed: () => provider.toggleShortlist(profile.id),
          ),
        );
      },
    );
  }

  Widget _buildInterestCard(
    BuildContext context, {
    required UserModel profile,
    required Widget trailing,
  }) {
    final lang = AppLocalizations.of(context).locale.languageCode;
    String t(String v) => ProfileL10n.get(v, lang);

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => ProfileDetailScreen(profileId: profile.id),
            ),
          );
        },
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: CachedNetworkImage(
                  imageUrl: profile.profileImageUrl ?? '',
                  width: 72,
                  height: 72,
                  fit: BoxFit.cover,
                  errorWidget: (_, __, ___) => Container(
                    width: 72,
                    height: 72,
                    color: Colors.grey.shade200,
                    child: const Icon(Icons.person),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          profile.name,
                          style:
                              Theme.of(context).textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                  ),
                        ),
                        if (profile.isVerified) ...[
                          const SizedBox(width: 4),
                          const Icon(Icons.verified,
                              color: AppTheme.success, size: 16),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${profile.age} yrs | ${profile.heightDisplay} | ${t(profile.city)}',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                    ),
                    Text(
                      '${t(profile.occupation)} | ${t(profile.education)}',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              trailing,
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyState(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
  }) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 64, color: Colors.grey.shade400),
          const SizedBox(height: 16),
          Text(title,
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(color: AppTheme.textSecondary)),
          const SizedBox(height: 4),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 40),
            child: Text(
              subtitle,
              textAlign: TextAlign.center,
              style: Theme.of(context)
                  .textTheme
                  .bodySmall
                  ?.copyWith(color: AppTheme.textSecondary),
            ),
          ),
        ],
      ),
    );
  }
}
