import 'package:flutter/material.dart';

class AppLocalizations {
  final Locale locale;

  AppLocalizations(this.locale);

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  static final Map<String, Map<String, String>> _localizedValues = {
    'en': _en,
    'ta': _ta,
  };

  String get(String key) {
    return _localizedValues[locale.languageCode]?[key] ??
        _localizedValues['en']?[key] ??
        key;
  }

  // ─── English ────────────────────────────────────────────────
  static const Map<String, String> _en = {
    // App
    'app_name': 'Matrimony',
    'tagline': 'Find Your Perfect Match',
    'tagline_sub': 'Where hearts meet destiny',

    // Auth
    'login': 'Login',
    'register': 'Register',
    'create_account': 'Create Account',
    'email': 'Email',
    'password': 'Password',
    'phone': 'Phone Number',
    'full_name': 'Full Name',
    'forgot_password': 'Forgot Password?',
    'dont_have_account': "Don't have an account? ",
    'already_have_account': 'Already have an account? ',
    'or': 'OR',
    'continue_google': 'Continue with Google',
    'continue_phone': 'Continue with Phone',
    'accept_terms': 'I agree to the ',
    'terms': 'Terms & Conditions',
    'and': ' and ',
    'privacy': 'Privacy Policy',
    'profile_for': 'Profile for',
    'male': 'Male',
    'female': 'Female',
    'welcome_back': 'Welcome Back',
    'welcome_back_sub': 'Sign in to continue your journey of love',
    'join_us': 'Join Our Family',
    'join_us_sub': 'Create your profile and find your soulmate',

    // OTP
    'verify_otp': 'Verify OTP',
    'verification_code': 'Verification Code',
    'otp_sent_to': 'We have sent a verification code to',
    'verify': 'Verify',
    'didnt_receive': "Didn't receive the code? ",
    'resend': 'Resend',
    'resend_in': 'Resend in',

    // Home
    'home': 'Home',
    'discover': 'Discover',
    'new_matches': 'New Matches For You',
    'no_profiles': 'No profiles found',
    'clear_filters': 'Clear Filters',

    // Search
    'search': 'Search',
    'find_match': 'Find Your Match',
    'looking_for': 'Looking for',
    'age_range': 'Age Range',
    'religion': 'Religion',
    'mother_tongue': 'Mother Tongue',
    'education': 'Education',
    'marital_status': 'Marital Status',
    'state': 'State',
    'clear_all': 'Clear All',
    'profiles_found': 'profiles found',
    'modify_filters': 'Modify Filters',
    'no_matching': 'No matching profiles found',
    'any': 'Any',

    // Matches
    'matches': 'Matches',
    'received': 'Received',
    'sent': 'Sent',
    'shortlisted': 'Shortlisted',
    'no_interests_received': 'No interests received yet',
    'complete_profile_hint': 'Complete your profile to attract more interests',
    'no_interests_sent': 'No interests sent yet',
    'browse_hint': 'Browse profiles and send interests',
    'no_shortlisted': 'No shortlisted profiles',
    'bookmark_hint': 'Bookmark profiles you like to find them here',
    'pending': 'Pending',
    'accepted': 'Accepted',

    // Profile
    'view_profile': 'View Profile',
    'send_interest': 'Send Interest',
    'interest_sent': 'Interest Sent',
    'about_me': 'About Me',
    'basic_details': 'Basic Details',
    'education_career': 'Education & Career',
    'location': 'Location',
    'caste': 'Caste',
    'height': 'Height',
    'occupation': 'Occupation',
    'annual_income': 'Annual Income',
    'city': 'City',
    'country': 'Country',
    'chat': 'Chat',
    'verified': 'Verified',
    'premium': 'Premium',
    'online': 'Online',

    // Chat
    'messages': 'Messages',
    'no_messages': 'No messages yet',
    'start_conversation': 'Start a conversation with your matches',
    'type_message': 'Type a message...',
    'say_hello': 'Say hello! Start the conversation.',
    'today': 'Today',
    'yesterday': 'Yesterday',

    // Subscription
    'subscription_plans': 'Subscription Plans',
    'upgrade_premium': 'Upgrade to Premium',
    'better_matches': 'Get better matches with premium features',
    'subscribe_now': 'Subscribe Now',
    'current_plan': 'Current Plan',
    'popular': 'POPULAR',
    'months': 'months',
    'free': 'Free',

    // Settings
    'profile_settings': 'Profile & Settings',
    'edit_profile': 'Edit Profile',
    'verify_profile': 'Verify Profile',
    'not_verified': 'Not verified',
    'partner_preferences': 'Partner Preferences',
    'notifications': 'Notifications',
    'privacy_settings': 'Privacy Settings',
    'help_faq': 'Help & FAQ',
    'about': 'About',
    'logout': 'Logout',
    'logout_confirm': 'Are you sure you want to logout?',
    'cancel': 'Cancel',
    'save': 'Save',
    'save_changes': 'Save Changes',
    'profile_updated': 'Profile updated successfully!',
    'profile_complete': 'Profile Complete',
    'account': 'Account',
    'preferences': 'Preferences',
    'support': 'Support',

    // Partner Preferences
    'pref_subtitle': 'Define your ideal life partner',
    'pref_age': 'Age Range',
    'pref_height': 'Height Range',
    'pref_religion': 'Preferred Religion',
    'pref_caste': 'Preferred Caste',
    'pref_mother_tongue': 'Preferred Mother Tongue',
    'pref_education': 'Minimum Education',
    'pref_occupation': 'Preferred Occupation',
    'pref_income': 'Minimum Income',
    'pref_location': 'Preferred Location',
    'pref_marital': 'Preferred Marital Status',
    'pref_saved': 'Partner preferences saved!',
    'any_caste': 'Any Caste',
    'years': 'years',
    'cm': 'cm',

    // Notifications
    'notif_subtitle': 'Manage how you receive updates',
    'notif_new_match': 'New Match Alerts',
    'notif_new_match_desc': 'Get notified when someone matches your preferences',
    'notif_interest': 'Interest Notifications',
    'notif_interest_desc': 'When someone sends you an interest',
    'notif_accepted': 'Interest Accepted',
    'notif_accepted_desc': 'When your interest is accepted',
    'notif_message': 'Message Notifications',
    'notif_message_desc': 'New chat messages from matches',
    'notif_profile_view': 'Profile Views',
    'notif_profile_view_desc': 'When someone views your profile',
    'notif_shortlist': 'Shortlist Alerts',
    'notif_shortlist_desc': 'When someone shortlists your profile',
    'notif_promo': 'Promotions & Offers',
    'notif_promo_desc': 'Special deals and subscription offers',
    'notif_email': 'Email Notifications',
    'notif_email_desc': 'Receive updates via email',
    'notif_sms': 'SMS Notifications',
    'notif_sms_desc': 'Receive updates via SMS',
    'notif_saved': 'Notification settings saved!',

    // Privacy
    'privacy_subtitle': 'Control who sees your information',
    'privacy_photo': 'Photo Visibility',
    'privacy_photo_desc': 'Who can see your photos',
    'privacy_phone': 'Phone Number Visibility',
    'privacy_phone_desc': 'Who can see your phone number',
    'privacy_online': 'Online Status',
    'privacy_online_desc': 'Show when you are online',
    'privacy_shortlist_notif': 'Shortlist Notification',
    'privacy_shortlist_desc': 'Notify when you shortlist someone',
    'privacy_profile_visitors': 'Profile Visitors',
    'privacy_visitors_desc': 'Allow others to see you visited their profile',
    'privacy_hide_profile': 'Hide Profile',
    'privacy_hide_desc': 'Temporarily hide your profile from search',
    'privacy_blocked': 'Blocked Profiles',
    'privacy_blocked_desc': 'Manage blocked users',
    'privacy_blocked_count': 'blocked profiles',
    'privacy_delete': 'Delete Account',
    'privacy_delete_desc': 'Permanently delete your account and data',
    'privacy_everyone': 'Everyone',
    'privacy_matches': 'Matches Only',
    'privacy_nobody': 'Nobody',
    'privacy_saved': 'Privacy settings saved!',
    'privacy_delete_confirm': 'Are you sure you want to delete your account? This action cannot be undone.',
    'delete': 'Delete',
    'no_blocked': 'No blocked profiles',

    // Verify Profile
    'verify_subtitle': 'Get a verified badge on your profile',
    'verify_id': 'Government ID',
    'verify_id_desc': 'Aadhaar Card, PAN Card, Passport, or Driving License',
    'verify_photo': 'Photo Verification',
    'verify_photo_desc': 'Take a selfie to verify your identity',
    'verify_education_doc': 'Education Documents',
    'verify_education_desc': 'Upload your degree or diploma certificate',
    'verify_income_doc': 'Income Proof',
    'verify_income_desc': 'Salary slip, IT return, or bank statement',
    'verify_upload': 'Upload Document',
    'verify_take_selfie': 'Take Selfie',
    'verify_pending': 'Verification Pending',
    'verify_approved': 'Verified',
    'verify_not_uploaded': 'Not Uploaded',
    'verify_submit': 'Submit for Verification',
    'verify_submitted': 'Documents submitted for verification!',
    'verify_trust': 'Verified profiles get 3x more responses',

    // Help & FAQ
    'faq_subtitle': 'Find answers to common questions',
    'faq_general': 'General',
    'faq_account': 'Account & Profile',
    'faq_matching': 'Matching & Interests',
    'faq_subscription': 'Subscription & Payments',
    'faq_safety': 'Safety & Privacy',
    'contact_support': 'Contact Support',
    'contact_email': 'Email Us',
    'contact_phone': 'Call Us',
    'contact_chat': 'Live Chat',

    // About
    'about_app': 'About Matrimony',
    'about_desc': 'Trusted by millions of families to find their perfect match',
    'about_version': 'Version',
    'about_members': 'Registered Members',
    'about_matches': 'Successful Matches',
    'about_rating': 'App Rating',
    'about_rate': 'Rate Us',
    'about_share': 'Share App',
    'about_follow': 'Follow Us',

    // Edit Profile extras
    'profile_photos': 'Profile Photos',
    'add_photo': 'Add Photo',
    'date_of_birth': 'Date of Birth',
    'personal_info': 'Personal Information',
    'religious_info': 'Religious Information',
    'professional_info': 'Professional Information',
    'location_info': 'Location Information',
    'max_photos': 'You can upload up to 6 photos',

    // Language
    'language': 'Language',
    'english': 'English',
    'tamil': 'தமிழ்',
    'select_language': 'Select Language',
  };

  // ─── Tamil ──────────────────────────────────────────────────
  static const Map<String, String> _ta = {
    // App
    'app_name': 'மேட்ரிமோனி',
    'tagline': 'உங்கள் சரியான வாழ்க்கைத் துணையை கண்டறியுங்கள்',
    'tagline_sub': 'இதயங்கள் விதியை சந்திக்கும் இடம்',

    // Auth
    'login': 'உள்நுழை',
    'register': 'பதிவு செய்',
    'create_account': 'கணக்கை உருவாக்கு',
    'email': 'மின்னஞ்சல்',
    'password': 'கடவுச்சொல்',
    'phone': 'தொலைபேசி எண்',
    'full_name': 'முழு பெயர்',
    'forgot_password': 'கடவுச்சொல் மறந்துவிட்டதா?',
    'dont_have_account': 'கணக்கு இல்லையா? ',
    'already_have_account': 'ஏற்கனவே கணக்கு உள்ளதா? ',
    'or': 'அல்லது',
    'continue_google': 'Google மூலம் தொடரவும்',
    'continue_phone': 'தொலைபேசி மூலம் தொடரவும்',
    'accept_terms': 'நான் ஏற்றுக்கொள்கிறேன் ',
    'terms': 'விதிமுறைகள் மற்றும் நிபந்தனைகள்',
    'and': ' மற்றும் ',
    'privacy': 'தனியுரிமைக் கொள்கை',
    'profile_for': 'சுயவிவரம்',
    'male': 'ஆண்',
    'female': 'பெண்',
    'welcome_back': 'மீண்டும் வரவேற்கிறோம்',
    'welcome_back_sub': 'காதல் பயணத்தை தொடர உள்நுழையவும்',
    'join_us': 'எங்கள் குடும்பத்தில் சேருங்கள்',
    'join_us_sub': 'உங்கள் சுயவிவரத்தை உருவாக்கி உங்கள் ஆன்மத் துணையை கண்டறியுங்கள்',

    // OTP
    'verify_otp': 'OTP சரிபார்',
    'verification_code': 'சரிபார்ப்பு குறியீடு',
    'otp_sent_to': 'சரிபார்ப்பு குறியீடு அனுப்பப்பட்டது',
    'verify': 'சரிபார்',
    'didnt_receive': 'குறியீடு வரவில்லையா? ',
    'resend': 'மீண்டும் அனுப்பு',
    'resend_in': 'மீண்டும் அனுப்பு',

    // Home
    'home': 'முகப்பு',
    'discover': 'கண்டறி',
    'new_matches': 'உங்களுக்கான புதிய பொருத்தங்கள்',
    'no_profiles': 'சுயவிவரங்கள் கிடைக்கவில்லை',
    'clear_filters': 'வடிகட்டிகளை அழி',

    // Search
    'search': 'தேடு',
    'find_match': 'உங்கள் பொருத்தத்தை கண்டறியுங்கள்',
    'looking_for': 'தேடுவது',
    'age_range': 'வயது வரம்பு',
    'religion': 'மதம்',
    'mother_tongue': 'தாய்மொழி',
    'education': 'கல்வி',
    'marital_status': 'திருமண நிலை',
    'state': 'மாநிலம்',
    'clear_all': 'அனைத்தையும் அழி',
    'profiles_found': 'சுயவிவரங்கள் கிடைத்தன',
    'modify_filters': 'வடிகட்டிகளை மாற்று',
    'no_matching': 'பொருத்தமான சுயவிவரங்கள் இல்லை',
    'any': 'ஏதேனும்',

    // Matches
    'matches': 'பொருத்தங்கள்',
    'received': 'வந்தவை',
    'sent': 'அனுப்பியவை',
    'shortlisted': 'தேர்ந்தெடுத்தவை',
    'no_interests_received': 'இன்னும் ஆர்வங்கள் எதுவும் வரவில்லை',
    'complete_profile_hint': 'மேலும் ஆர்வங்களை ஈர்க்க உங்கள் சுயவிவரத்தை நிறைவு செய்யுங்கள்',
    'no_interests_sent': 'இன்னும் ஆர்வங்கள் அனுப்பவில்லை',
    'browse_hint': 'சுயவிவரங்களை பார்வையிட்டு ஆர்வம் அனுப்புங்கள்',
    'no_shortlisted': 'தேர்ந்தெடுத்த சுயவிவரங்கள் இல்லை',
    'bookmark_hint': 'உங்களுக்கு பிடித்த சுயவிவரங்களை புக்மார்க் செய்யுங்கள்',
    'pending': 'நிலுவையில்',
    'accepted': 'ஏற்றுக்கொள்ளப்பட்டது',

    // Profile
    'view_profile': 'சுயவிவரம் பார்',
    'send_interest': 'ஆர்வம் அனுப்பு',
    'interest_sent': 'ஆர்வம் அனுப்பப்பட்டது',
    'about_me': 'என்னை பற்றி',
    'basic_details': 'அடிப்படை விவரங்கள்',
    'education_career': 'கல்வி & தொழில்',
    'location': 'இருப்பிடம்',
    'caste': 'சாதி',
    'height': 'உயரம்',
    'occupation': 'தொழில்',
    'annual_income': 'ஆண்டு வருமானம்',
    'city': 'நகரம்',
    'country': 'நாடு',
    'chat': 'அரட்டை',
    'verified': 'சரிபார்க்கப்பட்டது',
    'premium': 'பிரீமியம்',
    'online': 'ஆன்லைன்',

    // Chat
    'messages': 'செய்திகள்',
    'no_messages': 'இன்னும் செய்திகள் இல்லை',
    'start_conversation': 'உங்கள் பொருத்தங்களுடன் உரையாடலை தொடங்குங்கள்',
    'type_message': 'செய்தியை தட்டச்சு செய்யுங்கள்...',
    'say_hello': 'வணக்கம் சொல்லுங்கள்!',
    'today': 'இன்று',
    'yesterday': 'நேற்று',

    // Subscription
    'subscription_plans': 'சந்தா திட்டங்கள்',
    'upgrade_premium': 'பிரீமியத்திற்கு மேம்படுத்து',
    'better_matches': 'பிரீமிய அம்சங்களுடன் சிறந்த பொருத்தங்களை பெறுங்கள்',
    'subscribe_now': 'இப்போது சந்தா செய்',
    'current_plan': 'தற்போதைய திட்டம்',
    'popular': 'பிரபலம்',
    'months': 'மாதங்கள்',
    'free': 'இலவசம்',

    // Settings
    'profile_settings': 'சுயவிவரம் & அமைப்புகள்',
    'edit_profile': 'சுயவிவரத்தை திருத்து',
    'verify_profile': 'சுயவிவரத்தை சரிபார்',
    'not_verified': 'சரிபார்க்கப்படவில்லை',
    'partner_preferences': 'துணை விருப்பங்கள்',
    'notifications': 'அறிவிப்புகள்',
    'privacy_settings': 'தனியுரிமை அமைப்புகள்',
    'help_faq': 'உதவி & கேள்விகள்',
    'about': 'பற்றி',
    'logout': 'வெளியேறு',
    'logout_confirm': 'நிச்சயமாக வெளியேற விரும்புகிறீர்களா?',
    'cancel': 'ரத்து',
    'save': 'சேமி',
    'save_changes': 'மாற்றங்களை சேமி',
    'profile_updated': 'சுயவிவரம் வெற்றிகரமாக புதுப்பிக்கப்பட்டது!',
    'profile_complete': 'சுயவிவரம் நிறைவு',
    'account': 'கணக்கு',
    'preferences': 'விருப்பங்கள்',
    'support': 'ஆதரவு',

    // Partner Preferences
    'pref_subtitle': 'உங்கள் சிறந்த வாழ்க்கைத் துணையை வரையறுக்கவும்',
    'pref_age': 'வயது வரம்பு',
    'pref_height': 'உயர வரம்பு',
    'pref_religion': 'விரும்பும் மதம்',
    'pref_caste': 'விரும்பும் சாதி',
    'pref_mother_tongue': 'விரும்பும் தாய்மொழி',
    'pref_education': 'குறைந்தபட்ச கல்வி',
    'pref_occupation': 'விரும்பும் தொழில்',
    'pref_income': 'குறைந்தபட்ச வருமானம்',
    'pref_location': 'விரும்பும் இடம்',
    'pref_marital': 'விரும்பும் திருமண நிலை',
    'pref_saved': 'துணை விருப்பங்கள் சேமிக்கப்பட்டன!',
    'any_caste': 'ஏதேனும் சாதி',
    'years': 'வயது',
    'cm': 'செமீ',

    // Notifications
    'notif_subtitle': 'புதுப்பிப்புகளை எவ்வாறு பெறுவது என்பதை நிர்வகிக்கவும்',
    'notif_new_match': 'புதிய பொருத்த எச்சரிக்கைகள்',
    'notif_new_match_desc': 'யாரேனும் உங்கள் விருப்பங்களுக்கு பொருந்தும்போது அறிவிப்பு',
    'notif_interest': 'ஆர்வ அறிவிப்புகள்',
    'notif_interest_desc': 'யாரேனும் உங்களுக்கு ஆர்வம் அனுப்பும்போது',
    'notif_accepted': 'ஆர்வம் ஏற்றுக்கொள்ளப்பட்டது',
    'notif_accepted_desc': 'உங்கள் ஆர்வம் ஏற்றுக்கொள்ளப்படும்போது',
    'notif_message': 'செய்தி அறிவிப்புகள்',
    'notif_message_desc': 'பொருத்தங்களிலிருந்து புதிய அரட்டை செய்திகள்',
    'notif_profile_view': 'சுயவிவர பார்வைகள்',
    'notif_profile_view_desc': 'யாரேனும் உங்கள் சுயவிவரத்தைப் பார்க்கும்போது',
    'notif_shortlist': 'குறுக்குப்பட்டியல் எச்சரிக்கைகள்',
    'notif_shortlist_desc': 'யாரேனும் உங்கள் சுயவிவரத்தை குறுக்குப்பட்டியலிடும்போது',
    'notif_promo': 'விளம்பரங்கள் & சலுகைகள்',
    'notif_promo_desc': 'சிறப்பு ஒப்பந்தங்கள் மற்றும் சந்தா சலுகைகள்',
    'notif_email': 'மின்னஞ்சல் அறிவிப்புகள்',
    'notif_email_desc': 'மின்னஞ்சல் வழியாக புதுப்பிப்புகளைப் பெறவும்',
    'notif_sms': 'SMS அறிவிப்புகள்',
    'notif_sms_desc': 'SMS வழியாக புதுப்பிப்புகளைப் பெறவும்',
    'notif_saved': 'அறிவிப்பு அமைப்புகள் சேமிக்கப்பட்டன!',

    // Privacy
    'privacy_subtitle': 'உங்கள் தகவலை யார் பார்க்கலாம் என்பதைக் கட்டுப்படுத்தவும்',
    'privacy_photo': 'புகைப்பட காட்சி',
    'privacy_photo_desc': 'உங்கள் புகைப்படங்களை யார் பார்க்கலாம்',
    'privacy_phone': 'தொலைபேசி எண் காட்சி',
    'privacy_phone_desc': 'உங்கள் தொலைபேசி எண்ணை யார் பார்க்கலாம்',
    'privacy_online': 'ஆன்லைன் நிலை',
    'privacy_online_desc': 'நீங்கள் ஆன்லைனில் இருக்கும்போது காட்டு',
    'privacy_shortlist_notif': 'குறுக்குப்பட்டியல் அறிவிப்பு',
    'privacy_shortlist_desc': 'நீங்கள் யாரையாவது குறுக்குப்பட்டியலிடும்போது அறிவிக்கவும்',
    'privacy_profile_visitors': 'சுயவிவர பார்வையாளர்கள்',
    'privacy_visitors_desc': 'நீங்கள் அவர்களின் சுயவிவரத்தைப் பார்வையிட்டதை மற்றவர்கள் பார்க்க அனுமதிக்கவும்',
    'privacy_hide_profile': 'சுயவிவரத்தை மறை',
    'privacy_hide_desc': 'தேடலில் இருந்து உங்கள் சுயவிவரத்தை தற்காலிகமாக மறைக்கவும்',
    'privacy_blocked': 'தடுக்கப்பட்ட சுயவிவரங்கள்',
    'privacy_blocked_desc': 'தடுக்கப்பட்ட பயனர்களை நிர்வகிக்கவும்',
    'privacy_blocked_count': 'தடுக்கப்பட்ட சுயவிவரங்கள்',
    'privacy_delete': 'கணக்கை நீக்கு',
    'privacy_delete_desc': 'உங்கள் கணக்கு மற்றும் தரவை நிரந்தரமாக நீக்கவும்',
    'privacy_everyone': 'அனைவருக்கும்',
    'privacy_matches': 'பொருத்தங்கள் மட்டும்',
    'privacy_nobody': 'யாரும் இல்லை',
    'privacy_saved': 'தனியுரிமை அமைப்புகள் சேமிக்கப்பட்டன!',
    'privacy_delete_confirm': 'உங்கள் கணக்கை நீக்க விரும்புகிறீர்களா? இந்த செயலை மீட்க முடியாது.',
    'delete': 'நீக்கு',
    'no_blocked': 'தடுக்கப்பட்ட சுயவிவரங்கள் இல்லை',

    // Verify Profile
    'verify_subtitle': 'உங்கள் சுயவிவரத்தில் சரிபார்க்கப்பட்ட பேட்ஜ் பெறுங்கள்',
    'verify_id': 'அரசு அடையாள அட்டை',
    'verify_id_desc': 'ஆதார் அட்டை, பான் அட்டை, கடவுச்சீட்டு அல்லது ஓட்டுநர் உரிமம்',
    'verify_photo': 'புகைப்பட சரிபார்ப்பு',
    'verify_photo_desc': 'உங்கள் அடையாளத்தை சரிபார்க்க செல்ஃபி எடுக்கவும்',
    'verify_education_doc': 'கல்வி ஆவணங்கள்',
    'verify_education_desc': 'உங்கள் பட்டம் அல்லது டிப்ளோமா சான்றிதழை பதிவேற்றவும்',
    'verify_income_doc': 'வருமான ஆதாரம்',
    'verify_income_desc': 'சம்பள சீட்டு, வருமான வரி அறிக்கை அல்லது வங்கி அறிக்கை',
    'verify_upload': 'ஆவணத்தை பதிவேற்று',
    'verify_take_selfie': 'செல்ஃபி எடு',
    'verify_pending': 'சரிபார்ப்பு நிலுவையில்',
    'verify_approved': 'சரிபார்க்கப்பட்டது',
    'verify_not_uploaded': 'பதிவேற்றப்படவில்லை',
    'verify_submit': 'சரிபார்ப்புக்கு சமர்ப்பிக்கவும்',
    'verify_submitted': 'ஆவணங்கள் சரிபார்ப்புக்கு சமர்ப்பிக்கப்பட்டன!',
    'verify_trust': 'சரிபார்க்கப்பட்ட சுயவிவரங்கள் 3 மடங்கு அதிக பதில்களைப் பெறும்',

    // Help & FAQ
    'faq_subtitle': 'பொதுவான கேள்விகளுக்கான பதில்களைக் கண்டறியுங்கள்',
    'faq_general': 'பொது',
    'faq_account': 'கணக்கு & சுயவிவரம்',
    'faq_matching': 'பொருத்தம் & ஆர்வங்கள்',
    'faq_subscription': 'சந்தா & கொடுப்பனவுகள்',
    'faq_safety': 'பாதுகாப்பு & தனியுரிமை',
    'contact_support': 'ஆதரவை தொடர்புகொள்',
    'contact_email': 'மின்னஞ்சல் அனுப்பு',
    'contact_phone': 'அழைக்கவும்',
    'contact_chat': 'நேரடி அரட்டை',

    // About
    'about_app': 'மேட்ரிமோனி பற்றி',
    'about_desc': 'லட்சக்கணக்கான குடும்பங்கள் தங்களின் சிறந்த பொருத்தத்தைக் கண்டறிய நம்புகின்றன',
    'about_version': 'பதிப்பு',
    'about_members': 'பதிவு செய்த உறுப்பினர்கள்',
    'about_matches': 'வெற்றிகரமான பொருத்தங்கள்',
    'about_rating': 'பயன்பாட்டு மதிப்பீடு',
    'about_rate': 'மதிப்பிடுங்கள்',
    'about_share': 'பயன்பாட்டைப் பகிரவும்',
    'about_follow': 'எங்களைப் பின்தொடரவும்',

    // Edit Profile extras
    'profile_photos': 'சுயவிவர புகைப்படங்கள்',
    'add_photo': 'புகைப்படம் சேர்',
    'date_of_birth': 'பிறந்த தேதி',
    'personal_info': 'தனிப்பட்ட தகவல்',
    'religious_info': 'மத தகவல்',
    'professional_info': 'தொழில்முறை தகவல்',
    'location_info': 'இருப்பிட தகவல்',
    'max_photos': 'நீங்கள் 6 புகைப்படங்கள் வரை பதிவேற்றலாம்',

    // Language
    'language': 'மொழி',
    'english': 'English',
    'tamil': 'தமிழ்',
    'select_language': 'மொழியை தேர்ந்தெடுக்கவும்',
  };
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) {
    return ['en', 'ta'].contains(locale.languageCode);
  }

  @override
  Future<AppLocalizations> load(Locale locale) async {
    return AppLocalizations(locale);
  }

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}
