import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../config/constants.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';

class PartnerPreferencesScreen extends StatefulWidget {
  const PartnerPreferencesScreen({super.key});

  @override
  State<PartnerPreferencesScreen> createState() =>
      _PartnerPreferencesScreenState();
}

class _PartnerPreferencesScreenState extends State<PartnerPreferencesScreen> {
  RangeValues _ageRange = const RangeValues(22, 32);
  RangeValues _heightRange = const RangeValues(150, 180);
  String? _religion;
  String? _caste;
  String? _motherTongue;
  String? _education;
  String? _occupation;
  String? _income;
  String? _state;
  String? _maritalStatus;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadPreferences();
  }

  Future<void> _loadPreferences() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) { _isLoading = false; return; }
    final data = await FirebaseService.getPartnerPreferences(uid);
    if (data != null && mounted) {
      setState(() {
        _ageRange = RangeValues(
          (data['min_age'] as num?)?.toDouble() ?? 22,
          (data['max_age'] as num?)?.toDouble() ?? 32,
        );
        _heightRange = RangeValues(
          (data['min_height'] as num?)?.toDouble() ?? 150,
          (data['max_height'] as num?)?.toDouble() ?? 180,
        );
        _religion = data['religion'] as String?;
        _caste = data['caste'] as String?;
        _motherTongue = data['mother_tongue'] as String?;
        _education = data['education'] as String?;
        _occupation = data['occupation'] as String?;
        _income = data['income'] as String?;
        _state = data['state'] as String?;
        _maritalStatus = data['marital_status'] as String?;
      });
    }
    if (mounted) setState(() => _isLoading = false);
  }

  Future<void> _save(AppLocalizations l) async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;

    await FirebaseService.savePartnerPreferences(uid, {
      'min_age': _ageRange.start.round(),
      'max_age': _ageRange.end.round(),
      'min_height': _heightRange.start.round(),
      'max_height': _heightRange.end.round(),
      'religion': _religion,
      'caste': _caste,
      'mother_tongue': _motherTongue,
      'education': _education,
      'occupation': _occupation,
      'income': _income,
      'state': _state,
      'marital_status': _maritalStatus,
    });

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l.get('pref_saved')),
          backgroundColor: AppTheme.success,
        ),
      );
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    if (_isLoading) {
      return Scaffold(
        appBar: AppBar(title: Text(l.get('partner_preferences'))),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(l.get('partner_preferences')),
        actions: [
          TextButton(
            onPressed: () => _save(l),
            child: Text(l.get('save')),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              l.get('pref_subtitle'),
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: AppTheme.textSecondary,
                  ),
            ),
            const SizedBox(height: 24),

            // Age Range
            _buildSectionTitle(context, l.get('pref_age')),
            Text(
              '${_ageRange.start.round()} - ${_ageRange.end.round()} ${l.get('years')}',
              style: TextStyle(
                color: AppTheme.primaryColor,
                fontWeight: FontWeight.w600,
              ),
            ),
            RangeSlider(
              values: _ageRange,
              min: 18,
              max: 60,
              divisions: 42,
              labels: RangeLabels(
                '${_ageRange.start.round()}',
                '${_ageRange.end.round()}',
              ),
              onChanged: (v) => setState(() => _ageRange = v),
            ),
            const SizedBox(height: 16),

            // Height Range
            _buildSectionTitle(context, l.get('pref_height')),
            Text(
              '${_heightRange.start.round()} - ${_heightRange.end.round()} ${l.get('cm')}',
              style: TextStyle(
                color: AppTheme.primaryColor,
                fontWeight: FontWeight.w600,
              ),
            ),
            RangeSlider(
              values: _heightRange,
              min: 120,
              max: 210,
              divisions: 90,
              labels: RangeLabels(
                '${_heightRange.start.round()}',
                '${_heightRange.end.round()}',
              ),
              onChanged: (v) => setState(() => _heightRange = v),
            ),
            const SizedBox(height: 16),

            // Religion
            _buildDropdown(
              label: l.get('pref_religion'),
              value: _religion,
              items: AppConstants.religions,
              onChanged: (v) => setState(() => _religion = v),
            ),
            const SizedBox(height: 16),

            // Caste
            _buildDropdown(
              label: l.get('pref_caste'),
              value: _caste,
              items: AppConstants.castes,
              onChanged: (v) => setState(() => _caste = v),
            ),
            const SizedBox(height: 16),

            // Mother Tongue
            _buildDropdown(
              label: l.get('pref_mother_tongue'),
              value: _motherTongue,
              items: AppConstants.motherTongues,
              onChanged: (v) => setState(() => _motherTongue = v),
            ),
            const SizedBox(height: 16),

            // Education
            _buildDropdown(
              label: l.get('pref_education'),
              value: _education,
              items: AppConstants.educations,
              onChanged: (v) => setState(() => _education = v),
            ),
            const SizedBox(height: 16),

            // Occupation
            _buildDropdown(
              label: l.get('pref_occupation'),
              value: _occupation,
              items: AppConstants.occupations,
              onChanged: (v) => setState(() => _occupation = v),
            ),
            const SizedBox(height: 16),

            // Income
            _buildDropdown(
              label: l.get('pref_income'),
              value: _income,
              items: AppConstants.annualIncomes,
              onChanged: (v) => setState(() => _income = v),
            ),
            const SizedBox(height: 16),

            // Marital Status
            _buildDropdown(
              label: l.get('pref_marital'),
              value: _maritalStatus,
              items: AppConstants.maritalStatuses,
              onChanged: (v) => setState(() => _maritalStatus = v),
            ),
            const SizedBox(height: 16),

            // Location
            _buildDropdown(
              label: l.get('pref_location'),
              value: _state,
              items: AppConstants.states,
              onChanged: (v) => setState(() => _state = v),
            ),
            const SizedBox(height: 32),

            SizedBox(
              width: double.infinity,
              height: 52,
              child: ElevatedButton(
                onPressed: () => _save(l),
                child: Text(l.get('save_changes')),
              ),
            ),
            const SizedBox(height: 20),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionTitle(BuildContext context, String title) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Text(
        title,
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w600,
            ),
      ),
    );
  }

  Widget _buildDropdown({
    required String label,
    required String? value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
  }) {
    return DropdownButtonFormField<String>(
      value: items.contains(value) ? value : null,
      decoration: InputDecoration(labelText: label),
      items: items
          .map((i) => DropdownMenuItem(value: i, child: Text(i)))
          .toList(),
      onChanged: onChanged,
    );
  }
}
