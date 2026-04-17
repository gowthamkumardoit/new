import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../config/constants.dart';
import '../../providers/profile_provider.dart';
import '../../widgets/profile_card.dart';
import '../profile/profile_detail_screen.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  String? _selectedGender;
  RangeValues _ageRange = const RangeValues(21, 35);
  String? _selectedReligion;
  String? _selectedCaste;
  String? _selectedMotherTongue;
  String? _selectedEducation;
  String? _selectedState;
  String? _selectedMaritalStatus;
  bool _showFilters = true;
  int _activeFiltersCount = 0;

  void _countActiveFilters() {
    int count = 0;
    if (_selectedGender != null) count++;
    if (_selectedReligion != null) count++;
    if (_selectedCaste != null) count++;
    if (_selectedMotherTongue != null) count++;
    if (_selectedEducation != null) count++;
    if (_selectedState != null) count++;
    if (_selectedMaritalStatus != null) count++;
    if (_ageRange.start != 21 || _ageRange.end != 35) count++;
    _activeFiltersCount = count;
  }

  void _applyFilters() {
    _countActiveFilters();
    context.read<ProfileProvider>().filterProfiles(
          gender: _selectedGender,
          minAge: _ageRange.start.round(),
          maxAge: _ageRange.end.round(),
          religion: _selectedReligion,
          motherTongue: _selectedMotherTongue,
          education: _selectedEducation,
          state: _selectedState,
          maritalStatus: _selectedMaritalStatus,
        );
    setState(() => _showFilters = false);
  }

  void _clearFilters() {
    setState(() {
      _selectedGender = null;
      _ageRange = const RangeValues(21, 35);
      _selectedReligion = null;
      _selectedCaste = null;
      _selectedMotherTongue = null;
      _selectedEducation = null;
      _selectedState = null;
      _selectedMaritalStatus = null;
      _activeFiltersCount = 0;
    });
    context.read<ProfileProvider>().clearFilters();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      body: _showFilters ? _buildFilters(l) : _buildResults(l),
    );
  }

  // ─── FILTER VIEW ────────────────────────────────────────────
  Widget _buildFilters(AppLocalizations l) {
    return CustomScrollView(
      slivers: [
        // Gradient header
        SliverToBoxAdapter(
          child: Container(
            padding: EdgeInsets.only(
              top: MediaQuery.of(context).padding.top + 16,
              left: 24,
              right: 24,
              bottom: 24,
            ),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: AppTheme.warmGradient,
              ),
              borderRadius: BorderRadius.vertical(
                bottom: Radius.circular(28),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.search, color: Colors.white, size: 28),
                    const SizedBox(width: 10),
                    Text(
                      l.get('find_match'),
                      style: GoogleFonts.playfairDisplay(
                        fontSize: 26,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  l.locale.languageCode == 'ta'
                      ? 'வடிகட்டிகளை அமைத்து உங்கள் சிறந்த பொருத்தத்தைக் கண்டறியுங்கள்'
                      : 'Set your filters and discover your perfect match',
                  style: GoogleFonts.poppins(
                    fontSize: 13,
                    color: Colors.white70,
                  ),
                ),
              ],
            ),
          ).animate().fadeIn(duration: 400.ms),
        ),

        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              // ── Gender Toggle ──
              _buildSectionLabel(l.get('looking_for')),
              const SizedBox(height: 10),
              Row(
                children: [
                  _buildGenderCard(
                    value: 'Male',
                    icon: Icons.male,
                    label: l.get('male'),
                    color: const Color(0xFF42A5F5),
                  ),
                  const SizedBox(width: 12),
                  _buildGenderCard(
                    value: 'Female',
                    icon: Icons.female,
                    label: l.get('female'),
                    color: AppTheme.primaryColor,
                  ),
                ],
              ),
              const SizedBox(height: 24),

              // ── Age Range ──
              _buildSectionLabel(l.get('age_range')),
              const SizedBox(height: 4),
              Row(
                children: [
                  _buildRangeBadge('${_ageRange.start.round()}'),
                  Expanded(
                    child: RangeSlider(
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
                  ),
                  _buildRangeBadge('${_ageRange.end.round()}'),
                ],
              ),
              const SizedBox(height: 16),

              // ── Filter Chips Grid ──
              _buildSectionLabel(l.locale.languageCode == 'ta'
                  ? 'விரிவான வடிகட்டிகள்'
                  : 'Detailed Filters'),
              const SizedBox(height: 12),

              _buildFilterCard(
                icon: Icons.temple_hindu_outlined,
                label: l.get('religion'),
                value: _selectedReligion,
                items: AppConstants.religions,
                anyLabel: '${l.get('any')} ${l.get('religion')}',
                onChanged: (v) => setState(() => _selectedReligion = v),
              ),
              _buildFilterCard(
                icon: Icons.group_outlined,
                label: l.get('caste'),
                value: _selectedCaste,
                items: AppConstants.castes,
                anyLabel: '${l.get('any')} ${l.get('caste')}',
                onChanged: (v) => setState(() => _selectedCaste = v),
              ),
              _buildFilterCard(
                icon: Icons.translate,
                label: l.get('mother_tongue'),
                value: _selectedMotherTongue,
                items: AppConstants.motherTongues,
                anyLabel: '${l.get('any')} ${l.get('mother_tongue')}',
                onChanged: (v) => setState(() => _selectedMotherTongue = v),
              ),
              _buildFilterCard(
                icon: Icons.school_outlined,
                label: l.get('education'),
                value: _selectedEducation,
                items: AppConstants.educations,
                anyLabel: '${l.get('any')} ${l.get('education')}',
                onChanged: (v) => setState(() => _selectedEducation = v),
              ),
              _buildFilterCard(
                icon: Icons.ring_volume_outlined,
                label: l.get('marital_status'),
                value: _selectedMaritalStatus,
                items: AppConstants.maritalStatuses,
                anyLabel: '${l.get('any')} ${l.get('marital_status')}',
                onChanged: (v) =>
                    setState(() => _selectedMaritalStatus = v),
              ),
              _buildFilterCard(
                icon: Icons.location_on_outlined,
                label: l.get('state'),
                value: _selectedState,
                items: AppConstants.states,
                anyLabel: '${l.get('any')} ${l.get('state')}',
                onChanged: (v) => setState(() => _selectedState = v),
              ),

              const SizedBox(height: 28),

              // ── Action Buttons ──
              Row(
                children: [
                  Expanded(
                    flex: 2,
                    child: SizedBox(
                      height: 52,
                      child: OutlinedButton.icon(
                        onPressed: _clearFilters,
                        icon: const Icon(Icons.clear_all, size: 20),
                        label: Text(
                          l.get('clear_all'),
                          overflow: TextOverflow.ellipsis,
                        ),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 3,
                    child: Container(
                      height: 52,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        gradient: const LinearGradient(
                          colors: [AppTheme.primaryColor, Color(0xFFFF5252)],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppTheme.primaryColor.withAlpha(80),
                            blurRadius: 12,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: ElevatedButton.icon(
                        onPressed: _applyFilters,
                        icon:
                            const Icon(Icons.search, size: 20, color: Colors.white),
                        label: Text(
                          l.get('search'),
                          style: const TextStyle(color: Colors.white),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.transparent,
                          shadowColor: Colors.transparent,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
            ]),
          ),
        ),
      ],
    );
  }

  Widget _buildGenderCard({
    required String value,
    required IconData icon,
    required String label,
    required Color color,
  }) {
    final selected = _selectedGender == value;

    return Expanded(
      child: GestureDetector(
        onTap: () {
          setState(() {
            _selectedGender = selected ? null : value;
          });
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
          padding: const EdgeInsets.symmetric(vertical: 18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            gradient: selected
                ? LinearGradient(
                    colors: [color, color.withAlpha(180)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  )
                : null,
            color: selected ? null : Colors.white,
            border: selected
                ? null
                : Border.all(color: Colors.grey.shade300, width: 1.5),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: color.withAlpha(80),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    )
                  ]
                : [
                    BoxShadow(
                      color: Colors.black.withAlpha(8),
                      blurRadius: 6,
                      offset: const Offset(0, 2),
                    )
                  ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 28,
                color: selected ? Colors.white : color,
              ),
              const SizedBox(width: 10),
              Text(
                label,
                style: GoogleFonts.poppins(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: selected ? Colors.white : AppTheme.textPrimary,
                ),
              ),
              if (selected) ...[
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(
                    color: Colors.white.withAlpha(50),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.check, size: 14, color: Colors.white),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRangeBadge(String text) {
    return Container(
      width: 40,
      height: 28,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppTheme.primaryColor.withAlpha(20),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w700,
          color: AppTheme.primaryColor,
        ),
      ),
    );
  }

  Widget _buildSectionLabel(String text) {
    return Text(
      text,
      style: GoogleFonts.poppins(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: AppTheme.textPrimary,
      ),
    );
  }

  Widget _buildFilterCard({
    required IconData icon,
    required String label,
    required String? value,
    required List<String> items,
    required String anyLabel,
    required ValueChanged<String?> onChanged,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: value != null
              ? AppTheme.primaryColor.withAlpha(60)
              : Colors.grey.shade200,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(6),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Icon(icon, size: 20, color: AppTheme.primaryColor),
          const SizedBox(width: 10),
          Expanded(
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: value,
                isExpanded: true,
                hint: Text(
                  label,
                  style: TextStyle(
                    color: AppTheme.textSecondary,
                    fontSize: 14,
                  ),
                ),
                icon: Icon(
                  value != null ? Icons.close : Icons.keyboard_arrow_down,
                  color: value != null
                      ? AppTheme.primaryColor
                      : AppTheme.textSecondary,
                  size: 20,
                ),
                style: TextStyle(
                  fontSize: 14,
                  color: AppTheme.textPrimary,
                ),
                items: [
                  DropdownMenuItem<String>(
                    value: null,
                    child: Text(
                      anyLabel,
                      style: TextStyle(color: AppTheme.textSecondary),
                    ),
                  ),
                  ...items.map(
                    (item) => DropdownMenuItem(
                      value: item,
                      child: Text(item),
                    ),
                  ),
                ],
                onChanged: onChanged,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ─── RESULTS VIEW ──────────────────────────────────────────
  Widget _buildResults(AppLocalizations l) {
    return Consumer<ProfileProvider>(
      builder: (context, provider, _) {
        final profiles = provider.profiles;

        return Column(
          children: [
            // Results header
            Container(
              padding: EdgeInsets.only(
                top: MediaQuery.of(context).padding.top + 8,
                left: 20,
                right: 12,
                bottom: 12,
              ),
              decoration: BoxDecoration(
                color: Colors.white,
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withAlpha(8),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Row(
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: AppTheme.primaryColor.withAlpha(20),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      '${profiles.length} ${l.get('profiles_found')}',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.primaryColor,
                      ),
                    ),
                  ),
                  if (_activeFiltersCount > 0) ...[
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppTheme.gold.withAlpha(40),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '$_activeFiltersCount filters',
                        style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                      ),
                    ),
                  ],
                  const Spacer(),
                  TextButton.icon(
                    onPressed: () => setState(() => _showFilters = true),
                    icon: const Icon(Icons.tune, size: 18),
                    label: Text(l.get('modify_filters')),
                    style: TextButton.styleFrom(
                      foregroundColor: AppTheme.primaryColor,
                    ),
                  ),
                ],
              ),
            ),

            // Results list
            Expanded(
              child: profiles.isEmpty
                  ? _buildEmptyResults(l)
                  : ListView.builder(
                      padding: const EdgeInsets.only(top: 8, bottom: 80),
                      itemCount: profiles.length,
                      itemBuilder: (context, index) {
                        final profile = profiles[index];
                        return ProfileCard(
                          profile: profile,
                          isShortlisted: provider.shortlistedIds
                              .contains(profile.id),
                          interestSent: provider.sentInterestIds
                              .contains(profile.id),
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => ProfileDetailScreen(
                                    profileId: profile.id),
                              ),
                            );
                          },
                          onShortlist: () =>
                              provider.toggleShortlist(profile.id),
                          onSendInterest: () =>
                              provider.sendInterest(profile.id),
                        );
                      },
                    ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildEmptyResults(AppLocalizations l) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: AppTheme.primaryColor.withAlpha(15),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.search_off,
                size: 56, color: AppTheme.primaryColor.withAlpha(120)),
          ),
          const SizedBox(height: 20),
          Text(
            l.get('no_matching'),
            style: GoogleFonts.poppins(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: AppTheme.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            l.locale.languageCode == 'ta'
                ? 'வடிகட்டிகளை மாற்றி மீண்டும் முயற்சிக்கவும்'
                : 'Try adjusting your filters for more results',
            style: TextStyle(
              fontSize: 13,
              color: AppTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            onPressed: () => setState(() => _showFilters = true),
            icon: const Icon(Icons.tune, size: 18),
            label: Text(l.get('modify_filters')),
          ),
        ],
      ),
    );
  }
}
