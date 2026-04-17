import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';

class PrivacySettingsScreen extends StatefulWidget {
  const PrivacySettingsScreen({super.key});

  @override
  State<PrivacySettingsScreen> createState() => _PrivacySettingsScreenState();
}

class _PrivacySettingsScreenState extends State<PrivacySettingsScreen> {
  String _photoVisibility = 'everyone';
  String _phoneVisibility = 'matches';
  bool _showOnline = true;
  bool _shortlistNotif = false;
  bool _profileVisitors = true;
  bool _hideProfile = false;
  int _blockedCount = 0;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) { setState(() => _isLoading = false); return; }
    final data = await FirebaseService.getPrivacySettings(uid);
    if (data != null && mounted) {
      setState(() {
        _photoVisibility = data['photo_visibility'] as String? ?? 'everyone';
        _phoneVisibility = data['phone_visibility'] as String? ?? 'matches';
        _showOnline = data['show_online'] as bool? ?? true;
        _shortlistNotif = data['shortlist_notif'] as bool? ?? false;
        _profileVisitors = data['profile_visitors'] as bool? ?? true;
        _hideProfile = data['hide_profile'] as bool? ?? false;
        _blockedCount = data['blocked_count'] as int? ?? 0;
      });
    }
    if (mounted) setState(() => _isLoading = false);
  }

  Future<void> _save() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;
    await FirebaseService.savePrivacySettings(uid, {
      'photo_visibility': _photoVisibility,
      'phone_visibility': _phoneVisibility,
      'show_online': _showOnline,
      'shortlist_notif': _shortlistNotif,
      'profile_visitors': _profileVisitors,
      'hide_profile': _hideProfile,
      'blocked_count': _blockedCount,
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    if (_isLoading) {
      return Scaffold(
        appBar: AppBar(title: Text(l.get('privacy_settings'))),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.get('privacy_settings'))),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: Text(
              l.get('privacy_subtitle'),
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: AppTheme.textSecondary),
            ),
          ),

          // Visibility
          _buildSectionHeader(context, l.get('privacy_photo')),
          _buildVisibilityTile(
            icon: Icons.photo_library_outlined,
            title: l.get('privacy_photo'),
            subtitle: l.get('privacy_photo_desc'),
            value: _photoVisibility,
            onChanged: (v) => setState(() => _photoVisibility = v),
            l: l,
          ),
          _buildVisibilityTile(
            icon: Icons.phone_outlined,
            title: l.get('privacy_phone'),
            subtitle: l.get('privacy_phone_desc'),
            value: _phoneVisibility,
            onChanged: (v) => setState(() => _phoneVisibility = v),
            l: l,
          ),

          const Divider(indent: 20, endIndent: 20),

          // Toggles
          SwitchListTile(
            secondary:
                const Icon(Icons.circle, color: AppTheme.primaryColor, size: 20),
            title: Text(l.get('privacy_online'),
                style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text(l.get('privacy_online_desc'),
                style:
                    TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
            value: _showOnline,
            activeThumbColor: AppTheme.primaryColor,
            onChanged: (v) => setState(() => _showOnline = v),
          ),
          SwitchListTile(
            secondary: const Icon(Icons.bookmark_border,
                color: AppTheme.primaryColor),
            title: Text(l.get('privacy_shortlist_notif'),
                style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text(l.get('privacy_shortlist_desc'),
                style:
                    TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
            value: _shortlistNotif,
            activeThumbColor: AppTheme.primaryColor,
            onChanged: (v) => setState(() => _shortlistNotif = v),
          ),
          SwitchListTile(
            secondary: const Icon(Icons.visibility_outlined,
                color: AppTheme.primaryColor),
            title: Text(l.get('privacy_profile_visitors'),
                style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text(l.get('privacy_visitors_desc'),
                style:
                    TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
            value: _profileVisitors,
            activeThumbColor: AppTheme.primaryColor,
            onChanged: (v) => setState(() => _profileVisitors = v),
          ),

          const Divider(indent: 20, endIndent: 20),

          // Hide profile
          SwitchListTile(
            secondary: Icon(Icons.visibility_off_outlined,
                color: _hideProfile ? AppTheme.error : AppTheme.primaryColor),
            title: Text(l.get('privacy_hide_profile'),
                style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text(l.get('privacy_hide_desc'),
                style:
                    TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
            value: _hideProfile,
            activeThumbColor: AppTheme.error,
            onChanged: (v) => setState(() => _hideProfile = v),
          ),

          // Blocked profiles
          ListTile(
            leading:
                const Icon(Icons.block, color: AppTheme.primaryColor),
            title: Text(l.get('privacy_blocked'),
                style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text('$_blockedCount ${l.get('privacy_blocked_count')}',
                style:
                    TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
            trailing: const Icon(Icons.chevron_right,
                color: AppTheme.textSecondary),
            onTap: () => _showBlockedList(context, l),
          ),

          const Divider(indent: 20, endIndent: 20, height: 32),

          // Delete Account
          ListTile(
            leading: const Icon(Icons.delete_forever, color: AppTheme.error),
            title: Text(l.get('privacy_delete'),
                style: const TextStyle(
                    fontWeight: FontWeight.w500, color: AppTheme.error)),
            subtitle: Text(l.get('privacy_delete_desc'),
                style: const TextStyle(fontSize: 12, color: AppTheme.error)),
            onTap: () => _showDeleteConfirm(context, l),
          ),

          // Save
          Padding(
            padding: const EdgeInsets.all(20),
            child: SizedBox(
              height: 52,
              child: ElevatedButton(
                onPressed: () async {
                  await _save();
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(l.get('privacy_saved')),
                        backgroundColor: AppTheme.success,
                      ),
                    );
                    Navigator.pop(context);
                  }
                },
                child: Text(l.get('save_changes')),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(BuildContext context, String title) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 4),
      child: Text(
        title,
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w600,
              color: AppTheme.primaryColor,
            ),
      ),
    );
  }

  Widget _buildVisibilityTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required String value,
    required ValueChanged<String> onChanged,
    required AppLocalizations l,
  }) {
    final options = {
      'everyone': l.get('privacy_everyone'),
      'matches': l.get('privacy_matches'),
      'nobody': l.get('privacy_nobody'),
    };

    return ListTile(
      leading: Icon(icon, color: AppTheme.primaryColor),
      title:
          Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      subtitle: Text(subtitle,
          style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
      trailing: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.primaryLight.withAlpha(80),
          borderRadius: BorderRadius.circular(12),
        ),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<String>(
            value: value,
            isDense: true,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: AppTheme.primaryColor,
            ),
            items: options.entries
                .map((e) =>
                    DropdownMenuItem(value: e.key, child: Text(e.value)))
                .toList(),
            onChanged: (v) {
              if (v != null) onChanged(v);
            },
          ),
        ),
      ),
    );
  }

  void _showBlockedList(BuildContext context, AppLocalizations l) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => Container(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              l.get('privacy_blocked'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 16),
            _buildBlockedUser('Ravi Kumar', 'Blocked on Mar 15, 2024'),
            _buildBlockedUser('Deepa Menon', 'Blocked on Jan 8, 2024'),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  Widget _buildBlockedUser(String name, String date) {
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: Colors.grey.shade200,
        child: const Icon(Icons.person, color: Colors.grey),
      ),
      title: Text(name),
      subtitle: Text(date, style: const TextStyle(fontSize: 12)),
      trailing: OutlinedButton(
        onPressed: () {},
        style: OutlinedButton.styleFrom(
          foregroundColor: AppTheme.error,
          side: const BorderSide(color: AppTheme.error),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          minimumSize: const Size(0, 32),
        ),
        child: const Text('Unblock', style: TextStyle(fontSize: 12)),
      ),
    );
  }

  void _showDeleteConfirm(BuildContext context, AppLocalizations l) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.get('privacy_delete')),
        content: Text(l.get('privacy_delete_confirm')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(l.get('cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(l.get('delete'),
                style: const TextStyle(color: AppTheme.error)),
          ),
        ],
      ),
    );
  }
}
