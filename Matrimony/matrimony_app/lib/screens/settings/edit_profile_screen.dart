import 'dart:io';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../config/app_theme.dart';
import '../../config/app_localizations.dart';
import '../../config/constants.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  late TextEditingController _nameController;
  late TextEditingController _aboutController;
  late TextEditingController _cityController;
  late TextEditingController _phoneController;
  late TextEditingController _emailController;
  DateTime? _dateOfBirth;
  String? _selectedGender;
  String? _selectedReligion;
  String? _selectedCaste;
  String? _selectedEducation;
  String? _selectedOccupation;
  String? _selectedIncome;
  String? _selectedMotherTongue;
  String? _selectedState;
  String? _selectedMaritalStatus;
  double _heightCm = 165;
  List<String> _photoUrls = [];
  bool _uploadingPhoto = false;
  final _picker = ImagePicker();

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthProvider>().currentUser;
    _nameController = TextEditingController(text: user?.name ?? '');
    _aboutController = TextEditingController(text: user?.aboutMe ?? '');
    _cityController = TextEditingController(text: user?.city ?? '');
    _phoneController = TextEditingController(text: user?.phone ?? '');
    _emailController = TextEditingController(text: user?.email ?? '');
    _dateOfBirth = user?.dateOfBirth;
    _selectedGender = user?.gender;
    _selectedReligion = user?.religion;
    _selectedCaste = user?.caste;
    _selectedEducation = user?.education;
    _selectedOccupation = user?.occupation;
    _selectedIncome = user?.annualIncome;
    _selectedMotherTongue = user?.motherTongue;
    _selectedState = user?.state;
    _selectedMaritalStatus = user?.maritalStatus;
    _heightCm = user?.heightCm ?? 165;
    _photoUrls = List.from(user?.photoUrls ?? []);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _aboutController.dispose();
    _cityController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final l = AppLocalizations.of(context);
    final auth = context.read<AuthProvider>();

    final data = {
      'name': _nameController.text.trim(),
      'about_me': _aboutController.text.trim(),
      'city': _cityController.text.trim(),
      'email': _emailController.text.trim(),
      'phone': _phoneController.text.trim(),
      'gender': _selectedGender ?? '',
      'date_of_birth': _dateOfBirth?.toIso8601String() ?? '',
      'height_cm': _heightCm,
      'religion': _selectedReligion ?? '',
      'caste': _selectedCaste ?? '',
      'mother_tongue': _selectedMotherTongue ?? '',
      'marital_status': _selectedMaritalStatus ?? '',
      'education': _selectedEducation ?? '',
      'occupation': _selectedOccupation ?? '',
      'annual_income': _selectedIncome ?? '',
      'state': _selectedState ?? '',
      'photo_urls': _photoUrls,
      'profile_image_url': _photoUrls.isNotEmpty ? _photoUrls.first : null,
    };

    await auth.updateProfile(data);

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l.get('profile_updated')),
          backgroundColor: AppTheme.success,
        ),
      );
      Navigator.pop(context);
    }
  }

  Future<void> _pickDateOfBirth() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _dateOfBirth ?? DateTime(2000, 1, 1),
      firstDate: DateTime(1960),
      lastDate: DateTime.now().subtract(const Duration(days: 365 * 18)),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: ColorScheme.light(
              primary: AppTheme.primaryColor,
              onPrimary: Colors.white,
              surface: Colors.white,
              onSurface: AppTheme.textPrimary,
            ),
          ),
          child: child!,
        );
      },
    );
    if (picked != null) {
      setState(() => _dateOfBirth = picked);
    }
  }

  String get _heightDisplay {
    final feet = (_heightCm / 30.48).floor();
    final inches = ((_heightCm % 30.48) / 2.54).round();
    return "$feet'$inches\" (${_heightCm.round()} cm)";
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.get('edit_profile')),
        actions: [
          TextButton(
            onPressed: _save,
            child: Text(l.get('save')),
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ─── Photos Section ─────────────────────────────
              _buildSectionHeader(context, l.get('profile_photos'),
                  Icons.photo_library_outlined),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Text(
                  l.get('max_photos'),
                  style: TextStyle(
                      fontSize: 12, color: AppTheme.textSecondary),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 120,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  children: [
                    ..._photoUrls.asMap().entries.map((entry) {
                      return _buildPhotoTile(entry.value, entry.key);
                    }),
                    if (_photoUrls.length < 6) _buildAddPhotoTile(l),
                  ],
                ),
              ),
              const SizedBox(height: 8),

              // ─── Personal Information ───────────────────────
              _buildSectionHeader(context, l.get('personal_info'),
                  Icons.person_outline),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: [
                    TextFormField(
                      controller: _nameController,
                      decoration: InputDecoration(
                        labelText: l.get('full_name'),
                        prefixIcon: const Icon(Icons.person_outline),
                      ),
                      validator: (v) =>
                          v == null || v.isEmpty ? 'Required' : null,
                    ),
                    const SizedBox(height: 14),

                    // Gender
                    DropdownButtonFormField<String>(
                      value: ['Male', 'Female'].contains(_selectedGender)
                          ? _selectedGender
                          : null,
                      decoration: InputDecoration(
                        labelText: l.get('profile_for'),
                        prefixIcon: const Icon(Icons.wc_outlined),
                      ),
                      items: ['Male', 'Female']
                          .map((g) =>
                              DropdownMenuItem(value: g, child: Text(g)))
                          .toList(),
                      onChanged: (v) => setState(() => _selectedGender = v),
                    ),
                    const SizedBox(height: 14),

                    // Date of Birth
                    GestureDetector(
                      onTap: _pickDateOfBirth,
                      child: AbsorbPointer(
                        child: TextFormField(
                          decoration: InputDecoration(
                            labelText: l.get('date_of_birth'),
                            prefixIcon:
                                const Icon(Icons.calendar_today_outlined),
                            hintText: _dateOfBirth != null
                                ? DateFormat('dd MMM yyyy')
                                    .format(_dateOfBirth!)
                                : 'Select date',
                          ),
                          controller: TextEditingController(
                            text: _dateOfBirth != null
                                ? DateFormat('dd MMM yyyy')
                                    .format(_dateOfBirth!)
                                : '',
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Height
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${l.get('height')}: $_heightDisplay',
                          style: Theme.of(context)
                              .textTheme
                              .bodySmall
                              ?.copyWith(fontWeight: FontWeight.w500),
                        ),
                        Slider(
                          value: _heightCm,
                          min: 120,
                          max: 210,
                          divisions: 90,
                          label: _heightDisplay,
                          onChanged: (v) =>
                              setState(() => _heightCm = v),
                        ),
                      ],
                    ),

                    // Marital Status
                    _buildDropdown(
                      label: l.get('marital_status'),
                      value: _selectedMaritalStatus,
                      items: AppConstants.maritalStatuses,
                      onChanged: (v) =>
                          setState(() => _selectedMaritalStatus = v),
                    ),
                    const SizedBox(height: 14),

                    // About
                    TextFormField(
                      controller: _aboutController,
                      maxLines: 4,
                      maxLength: 500,
                      decoration: InputDecoration(
                        labelText: l.get('about_me'),
                        alignLabelWithHint: true,
                        prefixIcon: const Padding(
                          padding: EdgeInsets.only(bottom: 60),
                          child: Icon(Icons.edit_note),
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // ─── Contact Info ───────────────────────────────
              _buildSectionHeader(
                  context, l.get('email'), Icons.contact_mail_outlined),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: [
                    TextFormField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: l.get('email'),
                        prefixIcon: const Icon(Icons.email_outlined),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _phoneController,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: l.get('phone'),
                        prefixIcon: const Icon(Icons.phone_outlined),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),

              // ─── Religious Info ─────────────────────────────
              _buildSectionHeader(context, l.get('religious_info'),
                  Icons.temple_hindu_outlined),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: [
                    _buildDropdown(
                      label: l.get('religion'),
                      value: _selectedReligion,
                      items: AppConstants.religions,
                      onChanged: (v) =>
                          setState(() => _selectedReligion = v),
                    ),
                    const SizedBox(height: 14),
                    _buildDropdown(
                      label: l.get('caste'),
                      value: _selectedCaste,
                      items: AppConstants.castes,
                      onChanged: (v) =>
                          setState(() => _selectedCaste = v),
                    ),
                    const SizedBox(height: 14),
                    _buildDropdown(
                      label: l.get('mother_tongue'),
                      value: _selectedMotherTongue,
                      items: AppConstants.motherTongues,
                      onChanged: (v) =>
                          setState(() => _selectedMotherTongue = v),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),

              // ─── Professional Info ──────────────────────────
              _buildSectionHeader(context, l.get('professional_info'),
                  Icons.work_outline),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: [
                    _buildDropdown(
                      label: l.get('education'),
                      value: _selectedEducation,
                      items: AppConstants.educations,
                      onChanged: (v) =>
                          setState(() => _selectedEducation = v),
                    ),
                    const SizedBox(height: 14),
                    _buildDropdown(
                      label: l.get('occupation'),
                      value: _selectedOccupation,
                      items: AppConstants.occupations,
                      onChanged: (v) =>
                          setState(() => _selectedOccupation = v),
                    ),
                    const SizedBox(height: 14),
                    _buildDropdown(
                      label: l.get('annual_income'),
                      value: _selectedIncome,
                      items: AppConstants.annualIncomes,
                      onChanged: (v) =>
                          setState(() => _selectedIncome = v),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),

              // ─── Location Info ──────────────────────────────
              _buildSectionHeader(context, l.get('location_info'),
                  Icons.location_on_outlined),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  children: [
                    TextFormField(
                      controller: _cityController,
                      decoration: InputDecoration(
                        labelText: l.get('city'),
                        prefixIcon: const Icon(Icons.location_city),
                      ),
                    ),
                    const SizedBox(height: 14),
                    _buildDropdown(
                      label: l.get('state'),
                      value: _selectedState,
                      items: AppConstants.states,
                      onChanged: (v) =>
                          setState(() => _selectedState = v),
                    ),
                  ],
                ),
              ),

              // Save button
              Padding(
                padding: const EdgeInsets.all(20),
                child: SizedBox(
                  width: double.infinity,
                  height: 52,
                  child: ElevatedButton(
                    onPressed: _save,
                    child: Text(l.get('save_changes')),
                  ),
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSectionHeader(
      BuildContext context, String title, IconData icon) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
      child: Row(
        children: [
          Icon(icon, size: 20, color: AppTheme.primaryColor),
          const SizedBox(width: 8),
          Text(
            title,
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w600,
                  color: AppTheme.primaryColor,
                ),
          ),
        ],
      ),
    );
  }

  Widget _buildPhotoTile(String url, int index) {
    return Container(
      width: 100,
      margin: const EdgeInsets.only(right: 10),
      child: Stack(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: CachedNetworkImage(
              imageUrl: url,
              width: 100,
              height: 120,
              fit: BoxFit.cover,
              errorWidget: (_, __, ___) => Container(
                color: Colors.grey.shade200,
                child: const Icon(Icons.broken_image),
              ),
            ),
          ),
          if (index == 0)
            Positioned(
              bottom: 0,
              left: 0,
              right: 0,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 3),
                decoration: BoxDecoration(
                  color: AppTheme.primaryColor.withAlpha(180),
                  borderRadius: const BorderRadius.vertical(
                      bottom: Radius.circular(12)),
                ),
                child: const Text(
                  'Main',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      color: Colors.white,
                      fontSize: 10,
                      fontWeight: FontWeight.w600),
                ),
              ),
            ),
          Positioned(
            top: 4,
            right: 4,
            child: GestureDetector(
              onTap: () => _deletePhoto(index),
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: const BoxDecoration(
                  color: AppTheme.error,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.close, color: Colors.white, size: 14),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _pickAndUploadPhoto() async {
    final uid = context.read<AuthProvider>().uid;
    if (uid == null) return;

    // Show source picker
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40, height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 16),
              ListTile(
                leading: const Icon(Icons.camera_alt, color: AppTheme.primaryColor),
                title: const Text('Camera'),
                onTap: () => Navigator.pop(context, ImageSource.camera),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library, color: AppTheme.primaryColor),
                title: const Text('Gallery'),
                onTap: () => Navigator.pop(context, ImageSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );

    if (source == null || !mounted) return;

    final picked = await _picker.pickImage(
      source: source,
      maxWidth: 1024,
      maxHeight: 1024,
      imageQuality: 80,
    );
    if (picked == null || !mounted) return;

    setState(() => _uploadingPhoto = true);

    try {
      final url = await FirebaseService.uploadProfileImage(
        uid,
        File(picked.path),
      );
      setState(() {
        _photoUrls.add(url);
        // Set first photo as profile image if none exists
        _uploadingPhoto = false;
      });
    } catch (e) {
      setState(() => _uploadingPhoto = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Upload failed: ${e.toString()}'),
            backgroundColor: AppTheme.error,
          ),
        );
      }
    }
  }

  Future<void> _deletePhoto(int index) async {
    final url = _photoUrls[index];
    setState(() => _photoUrls.removeAt(index));
    // Delete from Firebase Storage in background
    FirebaseService.deletePhoto(url);
  }

  Widget _buildAddPhotoTile(AppLocalizations l) {
    return GestureDetector(
      onTap: _uploadingPhoto ? null : _pickAndUploadPhoto,
      child: Container(
        width: 100,
        height: 120,
        margin: const EdgeInsets.only(right: 10),
        decoration: BoxDecoration(
          border: Border.all(
              color: AppTheme.primaryColor.withAlpha(100),
              width: 2,
              strokeAlign: BorderSide.strokeAlignInside),
          borderRadius: BorderRadius.circular(12),
          color: AppTheme.primaryLight.withAlpha(40),
        ),
        child: _uploadingPhoto
            ? const Center(
                child: SizedBox(
                  width: 28,
                  height: 28,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              )
            : Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.add_a_photo_outlined,
                      color: AppTheme.primaryColor, size: 28),
                  const SizedBox(height: 4),
                  Text(
                    l.get('add_photo'),
                    style: TextStyle(
                        fontSize: 11,
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.w500),
                  ),
                ],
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
