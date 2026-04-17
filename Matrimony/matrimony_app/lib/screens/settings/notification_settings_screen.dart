import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';

class NotificationSettingsScreen extends StatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  State<NotificationSettingsScreen> createState() =>
      _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState
    extends State<NotificationSettingsScreen> {
  bool _newMatch = true;
  bool _interest = true;
  bool _accepted = true;
  bool _message = true;
  bool _profileView = false;
  bool _shortlist = true;
  bool _promo = false;
  bool _email = true;
  bool _sms = false;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) { setState(() => _isLoading = false); return; }
    final data = await FirebaseService.getNotificationSettings(uid);
    if (data != null && mounted) {
      setState(() {
        _newMatch = data['new_match'] as bool? ?? true;
        _interest = data['interest'] as bool? ?? true;
        _accepted = data['accepted'] as bool? ?? true;
        _message = data['message'] as bool? ?? true;
        _profileView = data['profile_view'] as bool? ?? false;
        _shortlist = data['shortlist'] as bool? ?? true;
        _promo = data['promo'] as bool? ?? false;
        _email = data['email'] as bool? ?? true;
        _sms = data['sms'] as bool? ?? false;
      });
    }
    if (mounted) setState(() => _isLoading = false);
  }

  Future<void> _save() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;
    await FirebaseService.saveNotificationSettings(uid, {
      'new_match': _newMatch,
      'interest': _interest,
      'accepted': _accepted,
      'message': _message,
      'profile_view': _profileView,
      'shortlist': _shortlist,
      'promo': _promo,
      'email': _email,
      'sms': _sms,
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    if (_isLoading) {
      return Scaffold(
        appBar: AppBar(title: Text(l.get('notifications'))),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.get('notifications'))),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: Text(
              l.get('notif_subtitle'),
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: AppTheme.textSecondary),
            ),
          ),

          // Activity
          _buildSectionHeader(context, l.get('matches')),
          _buildToggle(
            icon: Icons.people_outline,
            title: l.get('notif_new_match'),
            subtitle: l.get('notif_new_match_desc'),
            value: _newMatch,
            onChanged: (v) => setState(() => _newMatch = v),
          ),
          _buildToggle(
            icon: Icons.favorite_border,
            title: l.get('notif_interest'),
            subtitle: l.get('notif_interest_desc'),
            value: _interest,
            onChanged: (v) => setState(() => _interest = v),
          ),
          _buildToggle(
            icon: Icons.check_circle_outline,
            title: l.get('notif_accepted'),
            subtitle: l.get('notif_accepted_desc'),
            value: _accepted,
            onChanged: (v) => setState(() => _accepted = v),
          ),
          _buildToggle(
            icon: Icons.chat_bubble_outline,
            title: l.get('notif_message'),
            subtitle: l.get('notif_message_desc'),
            value: _message,
            onChanged: (v) => setState(() => _message = v),
          ),

          _buildSectionHeader(context, l.get('profile_settings')),
          _buildToggle(
            icon: Icons.visibility_outlined,
            title: l.get('notif_profile_view'),
            subtitle: l.get('notif_profile_view_desc'),
            value: _profileView,
            onChanged: (v) => setState(() => _profileView = v),
          ),
          _buildToggle(
            icon: Icons.bookmark_border,
            title: l.get('notif_shortlist'),
            subtitle: l.get('notif_shortlist_desc'),
            value: _shortlist,
            onChanged: (v) => setState(() => _shortlist = v),
          ),

          _buildSectionHeader(context, l.get('preferences')),
          _buildToggle(
            icon: Icons.local_offer_outlined,
            title: l.get('notif_promo'),
            subtitle: l.get('notif_promo_desc'),
            value: _promo,
            onChanged: (v) => setState(() => _promo = v),
          ),
          _buildToggle(
            icon: Icons.email_outlined,
            title: l.get('notif_email'),
            subtitle: l.get('notif_email_desc'),
            value: _email,
            onChanged: (v) => setState(() => _email = v),
          ),
          _buildToggle(
            icon: Icons.sms_outlined,
            title: l.get('notif_sms'),
            subtitle: l.get('notif_sms_desc'),
            value: _sms,
            onChanged: (v) => setState(() => _sms = v),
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
                        content: Text(l.get('notif_saved')),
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
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 8),
      child: Text(
        title,
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w600,
              color: AppTheme.primaryColor,
            ),
      ),
    );
  }

  Widget _buildToggle({
    required IconData icon,
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return SwitchListTile(
      secondary: Icon(icon, color: AppTheme.primaryColor),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      subtitle: Text(
        subtitle,
        style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
      ),
      value: value,
      activeColor: AppTheme.primaryColor,
      onChanged: onChanged,
    );
  }
}
