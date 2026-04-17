class UserModel {
  final String id;
  final String name;
  final String email;
  final String phone;
  final String? profileImageUrl;
  final String gender;
  final DateTime dateOfBirth;
  final String religion;
  final String caste;
  final String motherTongue;
  final String maritalStatus;
  final double heightCm;
  final String education;
  final String occupation;
  final String annualIncome;
  final String city;
  final String state;
  final String country;
  final String aboutMe;
  final String? partnerPreferences;
  final List<String> photoUrls;
  final bool isVerified;
  final bool isPremium;
  final String subscriptionPlan;
  final DateTime createdAt;
  final DateTime? lastActive;

  UserModel({
    required this.id,
    required this.name,
    required this.email,
    required this.phone,
    this.profileImageUrl,
    required this.gender,
    required this.dateOfBirth,
    required this.religion,
    required this.caste,
    required this.motherTongue,
    required this.maritalStatus,
    required this.heightCm,
    required this.education,
    required this.occupation,
    required this.annualIncome,
    required this.city,
    required this.state,
    required this.country,
    required this.aboutMe,
    this.partnerPreferences,
    this.photoUrls = const [],
    this.isVerified = false,
    this.isPremium = false,
    this.subscriptionPlan = 'free',
    required this.createdAt,
    this.lastActive,
  });

  int get age {
    final now = DateTime.now();
    int age = now.year - dateOfBirth.year;
    if (now.month < dateOfBirth.month ||
        (now.month == dateOfBirth.month && now.day < dateOfBirth.day)) {
      age--;
    }
    return age;
  }

  String get heightDisplay {
    final feet = (heightCm / 30.48).floor();
    final inches = ((heightCm % 30.48) / 2.54).round();
    return "$feet'$inches\"";
  }

  static DateTime _parseDate(dynamic value) {
    if (value == null) return DateTime.now();
    if (value is DateTime) return value;
    if (value is String) return DateTime.tryParse(value) ?? DateTime.now();
    // Firestore Timestamp
    if (value.runtimeType.toString().contains('Timestamp')) {
      return (value as dynamic).toDate() as DateTime;
    }
    return DateTime.now();
  }

  static DateTime? _parseDateNullable(dynamic value) {
    if (value == null) return null;
    return _parseDate(value);
  }

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      phone: json['phone'] as String? ?? '',
      profileImageUrl: json['profile_image_url'] as String?,
      gender: json['gender'] as String? ?? '',
      dateOfBirth: _parseDate(json['date_of_birth']),
      religion: json['religion'] as String? ?? '',
      caste: json['caste'] as String? ?? '',
      motherTongue: json['mother_tongue'] as String? ?? '',
      maritalStatus: json['marital_status'] as String? ?? '',
      heightCm: (json['height_cm'] as num?)?.toDouble() ?? 165,
      education: json['education'] as String? ?? '',
      occupation: json['occupation'] as String? ?? '',
      annualIncome: json['annual_income'] as String? ?? '',
      city: json['city'] as String? ?? '',
      state: json['state'] as String? ?? '',
      country: json['country'] as String? ?? 'India',
      aboutMe: json['about_me'] as String? ?? '',
      partnerPreferences: json['partner_preferences'] as String?,
      photoUrls: List<String>.from(json['photo_urls'] ?? []),
      isVerified: json['is_verified'] as bool? ?? false,
      isPremium: json['is_premium'] as bool? ?? false,
      subscriptionPlan: json['subscription_plan'] as String? ?? 'free',
      createdAt: _parseDate(json['created_at']),
      lastActive: _parseDateNullable(json['last_active']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      'phone': phone,
      'profile_image_url': profileImageUrl,
      'gender': gender,
      'date_of_birth': dateOfBirth.toIso8601String(),
      'religion': religion,
      'caste': caste,
      'mother_tongue': motherTongue,
      'marital_status': maritalStatus,
      'height_cm': heightCm,
      'education': education,
      'occupation': occupation,
      'annual_income': annualIncome,
      'city': city,
      'state': state,
      'country': country,
      'about_me': aboutMe,
      'partner_preferences': partnerPreferences,
      'photo_urls': photoUrls,
      'is_verified': isVerified,
      'is_premium': isPremium,
      'subscription_plan': subscriptionPlan,
      'created_at': createdAt.toIso8601String(),
      'last_active': lastActive?.toIso8601String(),
    };
  }

  UserModel copyWith({
    String? name,
    String? email,
    String? phone,
    String? profileImageUrl,
    String? gender,
    DateTime? dateOfBirth,
    String? religion,
    String? caste,
    String? motherTongue,
    String? maritalStatus,
    double? heightCm,
    String? education,
    String? occupation,
    String? annualIncome,
    String? city,
    String? state,
    String? country,
    String? aboutMe,
    String? partnerPreferences,
    List<String>? photoUrls,
    bool? isVerified,
    bool? isPremium,
    String? subscriptionPlan,
    DateTime? lastActive,
  }) {
    return UserModel(
      id: id,
      name: name ?? this.name,
      email: email ?? this.email,
      phone: phone ?? this.phone,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      religion: religion ?? this.religion,
      caste: caste ?? this.caste,
      motherTongue: motherTongue ?? this.motherTongue,
      maritalStatus: maritalStatus ?? this.maritalStatus,
      heightCm: heightCm ?? this.heightCm,
      education: education ?? this.education,
      occupation: occupation ?? this.occupation,
      annualIncome: annualIncome ?? this.annualIncome,
      city: city ?? this.city,
      state: state ?? this.state,
      country: country ?? this.country,
      aboutMe: aboutMe ?? this.aboutMe,
      partnerPreferences: partnerPreferences ?? this.partnerPreferences,
      photoUrls: photoUrls ?? this.photoUrls,
      isVerified: isVerified ?? this.isVerified,
      isPremium: isPremium ?? this.isPremium,
      subscriptionPlan: subscriptionPlan ?? this.subscriptionPlan,
      createdAt: createdAt,
      lastActive: lastActive ?? this.lastActive,
    );
  }
}
