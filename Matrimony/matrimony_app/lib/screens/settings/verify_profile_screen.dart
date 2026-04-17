import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';

enum VerifyStatus { notUploaded, pending, approved }

class VerifyProfileScreen extends StatefulWidget {
  const VerifyProfileScreen({super.key});

  @override
  State<VerifyProfileScreen> createState() => _VerifyProfileScreenState();
}

class _VerifyProfileScreenState extends State<VerifyProfileScreen> {
  VerifyStatus _idStatus = VerifyStatus.notUploaded;
  VerifyStatus _photoStatus = VerifyStatus.notUploaded;
  VerifyStatus _eduStatus = VerifyStatus.notUploaded;
  VerifyStatus _incomeStatus = VerifyStatus.notUploaded;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;
    final data = await FirebaseService.getVerificationStatus(uid);
    if (data != null && mounted) {
      setState(() {
        _idStatus = _parseStatus(data['id_status']);
        _photoStatus = _parseStatus(data['photo_status']);
        _eduStatus = _parseStatus(data['edu_status']);
        _incomeStatus = _parseStatus(data['income_status']);
      });
    }
  }

  VerifyStatus _parseStatus(dynamic value) {
    if (value == 'pending') return VerifyStatus.pending;
    if (value == 'approved') return VerifyStatus.approved;
    return VerifyStatus.notUploaded;
  }

  Future<void> _saveStatus() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;
    await FirebaseService.saveVerificationStatus(uid, {
      'id_status': _idStatus.name,
      'photo_status': _photoStatus.name,
      'edu_status': _eduStatus.name,
      'income_status': _incomeStatus.name,
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l.get('verify_profile'))),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // Header banner
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: const BoxDecoration(
                gradient: LinearGradient(colors: AppTheme.primaryGradient),
              ),
              child: Column(
                children: [
                  const Icon(Icons.verified_user,
                      color: Colors.white, size: 48),
                  const SizedBox(height: 12),
                  Text(
                    l.get('verify_subtitle'),
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(30),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      l.get('verify_trust'),
                      style: const TextStyle(
                          color: Colors.white70, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 8),

            // Verification items
            _buildVerifyCard(
              context,
              l: l,
              icon: Icons.badge_outlined,
              title: l.get('verify_id'),
              description: l.get('verify_id_desc'),
              status: _idStatus,
              actionLabel: l.get('verify_upload'),
              onAction: () {
                setState(() => _idStatus = VerifyStatus.pending);
                _saveStatus();
              },
            ),

            _buildVerifyCard(
              context,
              l: l,
              icon: Icons.camera_alt_outlined,
              title: l.get('verify_photo'),
              description: l.get('verify_photo_desc'),
              status: _photoStatus,
              actionLabel: l.get('verify_take_selfie'),
              onAction: () {
                setState(() => _photoStatus = VerifyStatus.pending);
                _saveStatus();
              },
            ),

            _buildVerifyCard(
              context,
              l: l,
              icon: Icons.school_outlined,
              title: l.get('verify_education_doc'),
              description: l.get('verify_education_desc'),
              status: _eduStatus,
              actionLabel: l.get('verify_upload'),
              onAction: () {
                setState(() => _eduStatus = VerifyStatus.pending);
                _saveStatus();
              },
            ),

            _buildVerifyCard(
              context,
              l: l,
              icon: Icons.account_balance_wallet_outlined,
              title: l.get('verify_income_doc'),
              description: l.get('verify_income_desc'),
              status: _incomeStatus,
              actionLabel: l.get('verify_upload'),
              onAction: () {
                setState(() => _incomeStatus = VerifyStatus.pending);
                _saveStatus();
              },
            ),

            // Submit button
            Padding(
              padding: const EdgeInsets.all(20),
              child: SizedBox(
                width: double.infinity,
                height: 52,
                child: ElevatedButton.icon(
                  onPressed: _hasAnyUpload
                      ? () async {
                          await _saveStatus();
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(l.get('verify_submitted')),
                                backgroundColor: AppTheme.success,
                              ),
                            );
                            Navigator.pop(context);
                          }
                        }
                      : null,
                  icon: const Icon(Icons.send),
                  label: Text(l.get('verify_submit')),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  bool get _hasAnyUpload =>
      _idStatus != VerifyStatus.notUploaded ||
      _photoStatus != VerifyStatus.notUploaded ||
      _eduStatus != VerifyStatus.notUploaded ||
      _incomeStatus != VerifyStatus.notUploaded;

  Widget _buildVerifyCard(
    BuildContext context, {
    required AppLocalizations l,
    required IconData icon,
    required String title,
    required String description,
    required VerifyStatus status,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    Color statusColor;
    String statusText;
    IconData statusIcon;

    switch (status) {
      case VerifyStatus.approved:
        statusColor = AppTheme.success;
        statusText = l.get('verify_approved');
        statusIcon = Icons.check_circle;
      case VerifyStatus.pending:
        statusColor = AppTheme.accent;
        statusText = l.get('verify_pending');
        statusIcon = Icons.hourglass_top;
      case VerifyStatus.notUploaded:
        statusColor = AppTheme.textSecondary;
        statusText = l.get('verify_not_uploaded');
        statusIcon = Icons.upload_file;
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: status == VerifyStatus.approved
              ? AppTheme.success.withAlpha(100)
              : AppTheme.divider,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppTheme.primaryLight.withAlpha(80),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: AppTheme.primaryColor, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: const TextStyle(
                            fontWeight: FontWeight.w600, fontSize: 15)),
                    const SizedBox(height: 2),
                    Text(description,
                        style: TextStyle(
                            fontSize: 12, color: AppTheme.textSecondary)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              // Status badge
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withAlpha(25),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(statusIcon, size: 14, color: statusColor),
                    const SizedBox(width: 4),
                    Text(
                      statusText,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: statusColor,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              if (status == VerifyStatus.notUploaded)
                SizedBox(
                  height: 34,
                  child: ElevatedButton.icon(
                    onPressed: onAction,
                    icon: Icon(
                      actionLabel == l.get('verify_take_selfie')
                          ? Icons.camera_alt
                          : Icons.upload,
                      size: 16,
                    ),
                    label: Text(actionLabel,
                        style: const TextStyle(fontSize: 12)),
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
