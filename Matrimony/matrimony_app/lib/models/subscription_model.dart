class SubscriptionPlan {
  final String id;
  final String name;
  final String description;
  final double price;
  final int durationMonths;
  final List<String> features;
  final bool isPopular;

  SubscriptionPlan({
    required this.id,
    required this.name,
    required this.description,
    required this.price,
    required this.durationMonths,
    required this.features,
    this.isPopular = false,
  });

  static final List<SubscriptionPlan> allPlans = [
    SubscriptionPlan(
      id: 'free', name: 'Free',
      description: 'Basic access to browse profiles',
      price: 0, durationMonths: 0,
      features: ['Browse profiles', 'Send up to 5 interests per day', 'View basic profile details'],
    ),
    SubscriptionPlan(
      id: 'silver', name: 'Silver',
      description: 'Enhanced features for serious seekers',
      price: 999, durationMonths: 3,
      features: ['All Free features', 'Send unlimited interests', 'View contact details', 'Chat with matches', 'Profile highlight for 1 week'],
    ),
    SubscriptionPlan(
      id: 'gold', name: 'Gold',
      description: 'Premium features for faster matches',
      price: 2499, durationMonths: 6, isPopular: true,
      features: ['All Silver features', 'Priority profile in search results', 'See who viewed your profile', 'Advanced search filters', 'Profile highlight for 1 month', 'Dedicated relationship advisor'],
    ),
    SubscriptionPlan(
      id: 'platinum', name: 'Platinum',
      description: 'Ultimate matrimony experience',
      price: 4999, durationMonths: 12,
      features: ['All Gold features', 'Top profile in search results', 'Profile boost every week', 'Video call feature', 'Background verification badge', 'Personal matchmaking assistant', 'Profile highlight for 3 months'],
    ),
  ];

  factory SubscriptionPlan.fromJson(Map<String, dynamic> json) {
    return SubscriptionPlan(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String,
      price: (json['price'] as num).toDouble(),
      durationMonths: json['duration_months'] as int,
      features: List<String>.from(json['features'] ?? []),
      isPopular: json['is_popular'] as bool? ?? false,
    );
  }
}
