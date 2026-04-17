/// Maps profile field values to Tamil translations.
/// Names stay as-is (transliterated, not translated).
class ProfileL10n {
  static String get(String value, String langCode) {
    if (langCode != 'ta') return value;
    return _tamilMap[value] ?? value;
  }

  static final Map<String, String> _tamilMap = {
    // ─── Gender ───────────────────────────────────────────────
    'Male': 'ஆண்',
    'Female': 'பெண்',

    // ─── Religion ─────────────────────────────────────────────
    'Hindu': 'இந்து',
    'Muslim': 'முஸ்லிம்',
    'Christian': 'கிறிஸ்தவர்',
    'Sikh': 'சீக்கியர்',
    'Buddhist': 'பௌத்தர்',
    'Jain': 'ஜைனர்',

    // ─── Marital Status ───────────────────────────────────────
    'Never Married': 'திருமணம் ஆகாதவர்',
    'Divorced': 'விவாகரத்து',
    'Widowed': 'விதவை / விதுரர்',
    'Awaiting Divorce': 'விவாகரத்து நிலுவையில்',

    // ─── Education ────────────────────────────────────────────
    'High School': 'உயர்நிலைப் பள்ளி',
    'Diploma': 'டிப்ளோமா',
    "Bachelor's Degree": 'இளங்கலை பட்டம்',
    "Master's Degree": 'முதுகலை பட்டம்',
    'Doctorate / PhD': 'முனைவர் பட்டம்',
    'Professional Degree': 'தொழில்முறை பட்டம்',

    // ─── Occupation ───────────────────────────────────────────
    'Software Engineer': 'மென்பொருள் பொறியாளர்',
    'Doctor': 'மருத்துவர்',
    'Engineer': 'பொறியாளர்',
    'Teacher / Professor': 'ஆசிரியர் / பேராசிரியர்',
    'Business Owner': 'வணிக உரிமையாளர்',
    'Government Employee': 'அரசு ஊழியர்',
    'Lawyer': 'வழக்கறிஞர்',
    'Chartered Accountant': 'பட்டய கணக்காளர்',
    'Banking Professional': 'வங்கி நிபுணர்',
    'Manager': 'மேலாளர்',
    'Scientist': 'விஞ்ஞானி',
    'Designer': 'வடிவமைப்பாளர்',
    'Nurse': 'செவிலியர்',
    'Pharmacist': 'மருந்தாளர்',
    'Architect': 'கட்டிடக்கலை நிபுணர்',
    'Consultant': 'ஆலோசகர்',
    'Freelancer': 'சுயதொழில்',
    'Student': 'மாணவர்',
    'Homemaker': 'இல்லத்தரசி',

    // ─── Income ───────────────────────────────────────────────
    'Below 2 Lakh': '2 லட்சத்திற்கு கீழ்',
    '2 - 5 Lakh': '2 - 5 லட்சம்',
    '5 - 10 Lakh': '5 - 10 லட்சம்',
    '10 - 20 Lakh': '10 - 20 லட்சம்',
    '20 - 30 Lakh': '20 - 30 லட்சம்',
    '30 - 50 Lakh': '30 - 50 லட்சம்',
    '50 Lakh - 1 Crore': '50 லட்சம் - 1 கோடி',
    'Above 1 Crore': '1 கோடிக்கு மேல்',
    'Not Specified': 'குறிப்பிடவில்லை',

    // ─── Mother Tongue ────────────────────────────────────────
    'Hindi': 'இந்தி',
    'English': 'ஆங்கிலம்',
    'Tamil': 'தமிழ்',
    'Telugu': 'தெலுங்கு',
    'Kannada': 'கன்னடம்',
    'Malayalam': 'மலையாளம்',
    'Marathi': 'மராத்தி',
    'Bengali': 'வங்காளம்',
    'Gujarati': 'குஜராத்தி',
    'Punjabi': 'பஞ்சாபி',
    'Urdu': 'உருது',
    'Odia': 'ஒடியா',
    'Assamese': 'அசாமி',

    // ─── States ───────────────────────────────────────────────
    'Andhra Pradesh': 'ஆந்திர பிரதேசம்',
    'Arunachal Pradesh': 'அருணாச்சல பிரதேசம்',
    'Assam': 'அசாம்',
    'Bihar': 'பீகார்',
    'Chhattisgarh': 'சத்தீஸ்கர்',
    'Goa': 'கோவா',
    'Gujarat': 'குஜராத்',
    'Haryana': 'அரியானா',
    'Himachal Pradesh': 'இமாச்சல பிரதேசம்',
    'Jharkhand': 'ஜார்கண்ட்',
    'Karnataka': 'கர்நாடகா',
    'Kerala': 'கேரளா',
    'Madhya Pradesh': 'மத்திய பிரதேசம்',
    'Maharashtra': 'மகாராஷ்டிரா',
    'Manipur': 'மணிப்பூர்',
    'Meghalaya': 'மேகாலயா',
    'Mizoram': 'மிசோரம்',
    'Nagaland': 'நாகாலாந்து',
    'Odisha': 'ஒடிசா',
    'Punjab': 'பஞ்சாப்',
    'Rajasthan': 'ராஜஸ்தான்',
    'Sikkim': 'சிக்கிம்',
    'Tamil Nadu': 'தமிழ்நாடு',
    'Telangana': 'தெலங்கானா',
    'Tripura': 'திரிபுரா',
    'Uttar Pradesh': 'உத்தர பிரதேசம்',
    'Uttarakhand': 'உத்தரகாண்ட்',
    'West Bengal': 'மேற்கு வங்காளம்',
    'Delhi': 'டெல்லி',

    // ─── Country ──────────────────────────────────────────────
    'India': 'இந்தியா',

    // ─── Cities ───────────────────────────────────────────────
    'Bangalore': 'பெங்களூர்',
    'Hyderabad': 'ஹைதராபாத்',
    'Ahmedabad': 'அகமதாபாத்',
    'Pune': 'புனே',
    'Chennai': 'சென்னை',
    'Trivandrum': 'திருவனந்தபுரம்',
    'Mumbai': 'மும்பை',

    // ─── Castes — Tamil Nadu ─────────────────────────────────
    'Brahmin - Iyer': 'பிராமணர் - ஐயர்',
    'Brahmin - Iyengar': 'பிராமணர் - ஐயங்கார்',
    'Brahmin - Smartha': 'பிராமணர் - ஸ்மார்த்தா',
    'Chettiar - Nattukottai (Nagarathar)': 'செட்டியார் - நாட்டுக்கோட்டை (நகரத்தார்)',
    'Chettiar - Arya Vysya': 'செட்டியார் - ஆர்ய வைசியா',
    'Chettiar - Komatti': 'செட்டியார் - கோமட்டி',
    'Chettiar - Devanga': 'செட்டியார் - தேவாங்கா',
    'Mudaliar - Agamudayar': 'முதலியார் - அகமுடையார்',
    'Mudaliar - Arcot': 'முதலியார் - ஆற்காடு',
    'Mudaliar - Saiva': 'முதலியார் - சைவ',
    'Mudaliar - Sengunthar': 'முதலியார் - செங்குந்தர்',
    'Mudaliar - Thuluva Vellala': 'முதலியார் - துளுவ வெள்ளாளர்',
    'Pillai - Nair': 'பிள்ளை - நாயர்',
    'Pillai - Saiva': 'பிள்ளை - சைவ',
    'Pillai - Thuluva Vellala': 'பிள்ளை - துளுவ வெள்ளாளர்',
    'Naidu': 'நாயுடு',
    'Reddiar': 'ரெட்டியார்',
    'Kshatriya - Raju': 'க்ஷத்ரிய - ராஜு',
    'Kshatriya - Nayakar': 'க்ஷத்ரிய - நாயக்கர்',
    'Kammavar Naidu': 'கம்மவர் நாயுடு',
    'Gounder - Kongu Vellala': 'கவுண்டர் - கொங்கு வெள்ளாளர்',
    'Gounder - Nattar': 'கவுண்டர் - நாட்டார்',
    'Gounder - Vanniya Gounder': 'கவுண்டர் - வன்னிய கவுண்டர்',
    'Gounder - Vettuva Gounder': 'கவுண்டர் - வேட்டுவ கவுண்டர்',
    'Thevar - Maravar': 'தேவர் - மறவர்',
    'Thevar - Kallar': 'தேவர் - கள்ளர்',
    'Thevar - Agamudayar': 'தேவர் - அகமுடையார்',
    'Thevar - Piranmalai Kallar': 'தேவர் - பிரான்மலை கள்ளர்',
    'Nadar': 'நாடார்',
    'Vanniyar - Vanniya Kula Kshatriya': 'வன்னியர் - வன்னிய குல க்ஷத்ரியர்',
    'Vishwakarma': 'விஸ்வகர்மா',
    'Yadava - Konar': 'யாதவர் - கோனார்',
    'Yadava - Idaiyar': 'யாதவர் - இடையர்',
    'Udayar': 'உடையார்',
    'Parkava Kulam': 'பார்கவ குலம்',
    'Senaithalaivar': 'சேனைத்தலைவர்',
    'Sozhiya Vellalar': 'சோழிய வெள்ளாளர்',
    'Kallar': 'கள்ளர்',
    'Maravar': 'மறவர்',
    'Servai': 'சேர்வை',
    'Nayakar': 'நாயக்கர்',
    'Naicker - Vanniya': 'நாயக்கர் - வன்னிய',
    'Naicker - Kamma': 'நாயக்கர் - கம்மா',
    'Padayachi': 'படையாச்சி',
    'Vellalar': 'வெள்ளாளர்',
    'Saiva Vellalar': 'சைவ வெள்ளாளர்',
    'Isai Vellalar': 'இசை வெள்ளாளர்',
    'Kongu Vellalar': 'கொங்கு வெள்ளாளர்',
    'Karaikkattu Vellalar': 'கரைக்காட்டு வெள்ளாளர்',
    'Pandaram': 'பண்டாரம்',
    'Sengunthar / Kaikolar': 'செங்குந்தர் / கைக்கோளர்',
    'Devendra Kula Vellalar': 'தேவேந்திர குல வெள்ளாளர்',
    'Adi Dravidar': 'ஆதி திராவிடர்',
    'Pallar': 'பள்ளர்',
    'Paraiyar': 'பறையர்',
    'Chakkiliyar': 'சக்கிலியர்',
    'Arunthathiyar': 'அருந்ததியர்',
    'Rowther': 'ரவுத்தர்',
    'Labbai': 'லப்பை',
    'Marakayar': 'மரக்காயர்',
    'Roman Catholic': 'ரோமன் கத்தோலிக்கர்',
    'CSI (Church of South India)': 'CSI (தென்னிந்திய திருச்சபை)',
    'Pentecost': 'பெந்தகோஸ்தே',
    'Nadar Christian': 'நாடார் கிறிஸ்தவர்',
    'Other': 'மற்றவை',
    'Inter-Caste': 'கலப்பு சாதி',
    'No Caste / No Bar': 'சாதி இல்லை / தடையில்லை',
    // Legacy caste names
    'Brahmin': 'பிராமணர்',
    'Reddy': 'ரெட்டி',
    'Patel': 'படேல்',
    'Verma': 'வர்மா',
    'Iyer': 'ஐயர்',
    'Nair': 'நாயர்',
    'Jat': 'ஜாட்',
    'Desai': 'தேசாய்',
  };

  /// Translates the "About Me" text for mock profiles
  static final Map<String, String> _aboutMeTamil = {
    '1':
        'நான் கனவுகளின் அழகை நம்பும் ஒரு மகிழ்ச்சியான, லட்சிய நபர். வாசிப்பு, பயணம் மற்றும் புதிய உணவு வகைகளை ஆராய்வதில் எனக்கு ஆர்வம்.',
    '2':
        'ஓவியம், இசை மற்றும் குடும்பத்துடன் தரமான நேரம் செலவிடுவதை ரசிக்கும் அர்ப்பணிப்பான மருத்துவ நிபுணர்.',
    '3':
        'நான் தொழில்ரீதியாக பட்டய கணக்காளர், இதயத்தால் ஒரு பயணி. புதிய இடங்களை ஆராய்வதும் வெவ்வேறு உணவுகளை முயற்சிப்பதும் எனக்கு பிடிக்கும்.',
    '4':
        'தொழில்நுட்ப ஆர்வலர் மற்றும் உடற்பயிற்சி ஆர்வலர். வாழ்க்கையை முழுமையாக வாழ்வதிலும் ஒவ்வொரு தருணத்தையும் போற்றுவதிலும் நம்பிக்கை கொண்டவன்.',
    '5':
        'வடிவமைப்பு மற்றும் கலையில் ஆர்வமுள்ள படைப்பாற்றல் நபர். பரதநாட்டியம், சமையல் மற்றும் நீண்ட பயணங்கள் எனக்கு மிகவும் பிடிக்கும்.',
    '6':
        'இயற்கை மற்றும் புகைப்படத்தின் மீது அன்பு கொண்ட ஆராய்ச்சி விஞ்ஞானி. அறிவார்ந்த உரையாடல்களை மதிக்கும் துணையை தேடுகிறேன்.',
    '7':
        'யோகா, சமையல் மற்றும் வார இறுதி சுற்றுலாக்களை ரசிக்கும் வங்கி நிபுணர். நவீன மதிப்புகளுடன் குடும்ப நோக்கு கொண்டவள்.',
    '8':
        'வெற்றிகரமான தொழில்நுட்ப நிறுவனத்தை நடத்தும் தொழில்முனைவோர். கிரிக்கெட், பயணம் மற்றும் காபி மேல் நல்ல உரையாடல்கள் பிடிக்கும்.',
  };

  static String getAboutMe(String profileId, String original, String langCode) {
    if (langCode != 'ta') return original;
    return _aboutMeTamil[profileId] ?? original;
  }
}
