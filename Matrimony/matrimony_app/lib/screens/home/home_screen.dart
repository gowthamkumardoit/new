import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/profile_provider.dart';
import '../../widgets/profile_card.dart';
import '../profile/profile_detail_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _loaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_loaded) {
      _loaded = true;
      final pp = context.read<ProfileProvider>();
      if (pp.allProfiles.isEmpty && !pp.isLoading) {
        pp.loadProfiles();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.favorite, color: AppTheme.primaryColor, size: 24),
            const SizedBox(width: 8),
            Text(
              l.get('app_name'),
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppTheme.primaryColor,
                  ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () {},
          ),
        ],
      ),
      body: Consumer<ProfileProvider>(
        builder: (context, profileProvider, _) {
          if (profileProvider.isLoading) {
            return const Center(child: CircularProgressIndicator());
          }

          final profiles = profileProvider.profiles;

          if (profiles.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.search_off,
                      size: 64, color: Colors.grey.shade400),
                  const SizedBox(height: 16),
                  Text(
                    l.get('no_profiles'),
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                  ),
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: () => profileProvider.clearFilters(),
                    child: Text(l.get('clear_filters')),
                  ),
                ],
              ),
            );
          }

          return RefreshIndicator(
            onRefresh: () => profileProvider.loadProfiles(),
            child: ListView.builder(
              padding: const EdgeInsets.only(top: 8, bottom: 80),
              itemCount: profiles.length,
              itemBuilder: (context, index) {
                final profile = profiles[index];
                return ProfileCard(
                  profile: profile,
                  isShortlisted:
                      profileProvider.shortlistedIds.contains(profile.id),
                  interestSent:
                      profileProvider.sentInterestIds.contains(profile.id),
                  onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) =>
                            ProfileDetailScreen(profileId: profile.id),
                      ),
                    );
                  },
                  onShortlist: () {
                    profileProvider.toggleShortlist(profile.id);
                  },
                  onSendInterest: () {
                    profileProvider.sendInterest(profile.id);
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                            '${l.get('interest_sent')} - ${profile.name}'),
                        backgroundColor: AppTheme.success,
                      ),
                    );
                  },
                );
              },
            ),
          );
        },
      ),
    );
  }
}
