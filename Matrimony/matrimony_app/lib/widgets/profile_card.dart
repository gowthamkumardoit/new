import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../config/app_theme.dart';
import '../config/app_localizations.dart';
import '../models/user_model.dart';
import '../utils/profile_l10n.dart';

class ProfileCard extends StatelessWidget {
  final UserModel profile;
  final VoidCallback onTap;
  final VoidCallback? onShortlist;
  final VoidCallback? onSendInterest;
  final bool isShortlisted;
  final bool interestSent;

  const ProfileCard({
    super.key,
    required this.profile,
    required this.onTap,
    this.onShortlist,
    this.onSendInterest,
    this.isShortlisted = false,
    this.interestSent = false,
  });

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final lang = l.locale.languageCode;
    final t = (String v) => ProfileL10n.get(v, lang);

    return GestureDetector(
      onTap: onTap,
      child: Card(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Image
            Stack(
              children: [
                ClipRRect(
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(16)),
                  child: CachedNetworkImage(
                    imageUrl: profile.profileImageUrl ?? '',
                    height: 220,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    placeholder: (_, __) => Container(
                      height: 220,
                      color: Colors.grey.shade200,
                      child: const Center(child: CircularProgressIndicator()),
                    ),
                    errorWidget: (_, __, ___) => Container(
                      height: 220,
                      color: Colors.grey.shade200,
                      child: const Icon(Icons.person, size: 60),
                    ),
                  ),
                ),
                // Verified Badge
                if (profile.isVerified)
                  Positioned(
                    top: 12,
                    left: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppTheme.success,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.verified,
                              color: Colors.white, size: 14),
                          const SizedBox(width: 4),
                          Text(
                            l.get('verified'),
                            style: const TextStyle(
                                color: Colors.white, fontSize: 11),
                          ),
                        ],
                      ),
                    ),
                  ),
                // Premium Badge
                if (profile.isPremium)
                  Positioned(
                    top: 12,
                    right: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppTheme.gold,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.star,
                              color: Colors.white, size: 14),
                          const SizedBox(width: 4),
                          Text(
                            l.get('premium'),
                            style: const TextStyle(
                                color: Colors.white, fontSize: 11),
                          ),
                        ],
                      ),
                    ),
                  ),
                // Shortlist button
                Positioned(
                  bottom: 12,
                  right: 12,
                  child: GestureDetector(
                    onTap: onShortlist,
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(26),
                            blurRadius: 6,
                          ),
                        ],
                      ),
                      child: Icon(
                        isShortlisted ? Icons.bookmark : Icons.bookmark_border,
                        color: isShortlisted
                            ? AppTheme.accent
                            : Colors.grey,
                        size: 22,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            // Profile Info
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${profile.name}, ${profile.age}',
                          style:
                              Theme.of(context).textTheme.titleMedium?.copyWith(
                                    fontWeight: FontWeight.bold,
                                  ),
                        ),
                      ),
                      if (profile.lastActive != null)
                        _buildOnlineIndicator(profile.lastActive!, l),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${profile.heightDisplay} | ${t(profile.religion)} | ${t(profile.caste)}',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${t(profile.occupation)} | ${t(profile.education)}',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      const Icon(Icons.location_on,
                          size: 14, color: AppTheme.textSecondary),
                      const SizedBox(width: 2),
                      Text(
                        '${t(profile.city)}, ${t(profile.state)}',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  // Action Buttons
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: interestSent ? null : onSendInterest,
                          icon: Icon(
                            interestSent
                                ? Icons.check_circle
                                : Icons.favorite_border,
                            size: 18,
                          ),
                          label: Text(
                            interestSent
                                ? l.get('interest_sent')
                                : l.get('send_interest'),
                            style: const TextStyle(fontSize: 12),
                            overflow: TextOverflow.ellipsis,
                            maxLines: 1,
                          ),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: onTap,
                          icon: const Icon(Icons.visibility, size: 18),
                          label: Text(
                            l.get('view_profile'),
                            style: const TextStyle(fontSize: 12),
                            overflow: TextOverflow.ellipsis,
                            maxLines: 1,
                          ),
                          style: ElevatedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOnlineIndicator(DateTime lastActive, AppLocalizations l) {
    final diff = DateTime.now().difference(lastActive);
    final isOnline = diff.inMinutes < 10;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(
            color: isOnline ? AppTheme.success : Colors.grey,
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: 4),
        Text(
          isOnline ? l.get('online') : _formatLastActive(diff),
          style: TextStyle(
            fontSize: 11,
            color: isOnline ? AppTheme.success : Colors.grey,
          ),
        ),
      ],
    );
  }

  String _formatLastActive(Duration diff) {
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    return '${diff.inDays}d ago';
  }
}
