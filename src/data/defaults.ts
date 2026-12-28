import { FaqInput, GENERATED_IMAGES, NoticeInput, ServiceInput, SiteSettings } from '../types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  shopName: 'स्टार जन सेवा केंद्र',
  regionalLabel: 'आपका साथी · आपकी सेवा में · ग्राम सलेपुर कोटला, हापुड़',
  proprietorName: 'स्टार सीएससी सेंटर',
  heroHeadline: 'सभी सरकारी और डिजिटल सेवाएं, एक ही विश्वसनीय स्थान पर।',
  heroDescription:
    'आधार, पैन कार्ड, आय-जाति-निवास प्रमाण पत्र, ऑनलाइन फॉर्म, बैंकिंग, बिल भुगतान और प्रिंटिंग की तेज़ एवं पारदर्शी सुविधा। घर बैठे ज़रूरी दस्तावेज़ देखें और अपना आवेदन ट्रैक करें।',
  heroCtaText: 'सेवा के लिए अनुरोध करें',
  heroImageUrl: GENERATED_IMAGES.heroCenter,
  aboutText:
    'स्टार जन सेवा केंद्र स्थानीय नागरिकों को सभी आवश्यक सरकारी और डिजिटल सेवाएं सीधे, सही शुल्क पर और समय से उपलब्ध कराने के लिए समर्पित है। हर आवेदन की रसीद और ट्रैकिंग नंबर प्रदान किया जाता है।',
  centerStatus: 'open',
  statusNote: 'आज सभी ऑनलाइन और बायोमेट्रिक सेवाएं चालू हैं।',
  phone: '9557054388',
  whatsapp: '919557054388',
  email: 'starcscsalepur@gmail.com',
  address: 'ग्राम सलेपुर कोटला, पोस्ट दहाना',
  cityDistrict: 'जिला हापुड़ (उ.प्र.)',
  mapUrl: 'https://maps.google.com/?q=Salepur+Kotla+Dahana+Hapur',
  weekdayHours: 'सोम – शनि: सुबह 9:00 – रात 10:00 बजे',
  sundayHours: 'रविवार: सुबह 9:00 – रात 10:00 बजे',
  footerDisclaimer:
    'अधिकृत डिजिटल नागरिक सुविधा केंद्र। सरकारी शुल्क आधिकारिक पोर्टल की रसीद के अनुसार लिया जाता है।',
  requireTrackingOtp: true,
};

export const STARTER_SERVICES: ServiceInput[] = [
  {
    title: 'नया पैन कार्ड व सुधार',
    subtitle: 'नाम, पिता का नाम, जन्म तिथि व हस्ताक्षर सुधार',
    category: 'Identity & KYC',
    description:
      'NSDL / UTI पोर्टल से नया पैन कार्ड बनवाएं या पुराने पैन कार्ड में नाम, जन्म तिथि और फोटो/हस्ताक्षर सुधार करवाएं।',
    fee: 150,
    feeNote: 'सरकारी शुल्क + सेवा शुल्क',
    processingTime: '7–12 दिन',
    documents: ['आधार कार्ड', '2 पासपोर्ट साइज फोटो', 'आधार से लिंक मोबाइल नंबर'],
    featured: true,
    active: true,
    sortOrder: 1,
  },
  {
    title: 'आधार प्रिंट व पीवीसी कार्ड ऑर्डर',
    subtitle: 'ई-आधार डाउनलोड, लेमिनेटेड प्रिंट व PVC कार्ड',
    category: 'Identity & KYC',
    description:
      'ई-आधार डाउनलोड, रंगीन लेमिनेटेड प्रिंट, तथा आधिकारिक पीवीसी कार्ड ऑर्डर करने में संपूर्ण सहायता।',
    fee: 50,
    feeNote: 'PVC कार्ड का सरकारी शुल्क अलग',
    processingTime: 'उसी दिन',
    documents: ['आधार नंबर / नामांकन पर्ची', 'OTP के लिए लिंक मोबाइल नंबर'],
    featured: true,
    active: true,
    sortOrder: 2,
  },
  {
    title: 'आय प्रमाण पत्र',
    subtitle: 'ई-डिस्ट्रिक्ट ऑनलाइन आवेदन व डाउनलोड',
    category: 'Certificates',
    description:
      'छात्रवृत्ति, राशन कार्ड एवं सरकारी योजनाओं के लिए आय प्रमाण पत्र का ऑनलाइन आवेदन और सत्यापन।',
    fee: 100,
    feeNote: 'सरकारी चालान + टाइपिंग शुल्क',
    processingTime: '7–15 दिन',
    documents: ['आधार कार्ड', 'राशन कार्ड', 'स्व-घोषणा पत्र', 'पासपोर्ट साइज फोटो'],
    featured: true,
    active: true,
    sortOrder: 3,
  },
  {
    title: 'जाति एवं निवास प्रमाण पत्र',
    subtitle: 'OBC / SC / ST जाति एवं मूल निवास प्रमाण पत्र',
    category: 'Certificates',
    description:
      'शिक्षा और सरकारी नौकरी आवेदन के लिए जाति तथा मूल निवास प्रमाण पत्र की संपूर्ण ऑनलाइन प्रक्रिया।',
    fee: 100,
    feeNote: 'सरकारी चालान + टाइपिंग शुल्क',
    processingTime: '7–15 दिन',
    documents: ['आधार कार्ड', 'परिवार रजिस्टर / राशन कार्ड', 'पासपोर्ट फोटो', 'पुराना प्रमाण पत्र (यदि हो)'],
    featured: false,
    active: true,
    sortOrder: 4,
  },
  {
    title: 'AEPS नकद निकासी व मनी ट्रांसफर',
    subtitle: 'अंगूठे से पैसे निकालें व किसी भी बैंक में भेजें',
    category: 'Banking & Bills',
    description:
      'सभी बैंक खाताधारकों के लिए आधार फिंगरप्रिंट से सुरक्षित नकद निकासी, बैलेंस जांच और मनी ट्रांसफर सुविधा।',
    fee: 20,
    feeNote: 'प्रति लेनदेन (राशि अनुसार)',
    processingTime: 'तुरंत',
    documents: ['आधार नंबर', 'बैंक का नाम'],
    featured: true,
    active: true,
    sortOrder: 5,
  },
  {
    title: 'बिजली बिल भुगतान व रिचार्ज',
    subtitle: 'बिजली बिल, मोबाइल, DTH, FASTag एवं गैस बुकिंग',
    category: 'Banking & Bills',
    description:
      'बिजली बिल ऑनलाइन जमा करें और तुरंत पक्की रसीद प्राप्त करें। सभी नेटवर्क के रिचार्ज उपलब्ध।',
    fee: 20,
    feeNote: 'बिल पर सेवा शुल्क',
    processingTime: 'तुरंत',
    documents: ['बिजली खाते का नंबर / पुराना बिल'],
    featured: false,
    active: true,
    sortOrder: 6,
  },
  {
    title: 'पीएम-किसान e-KYC व आयुष्मान कार्ड',
    subtitle: 'किसान सम्मान निधि व स्वास्थ्य कार्ड सेवा',
    category: 'Online Forms',
    description:
      'पीएम-किसान e-KYC, नया पंजीकरण, स्टेटस जांच और आयुष्मान भारत गोल्डन कार्ड डाउनलोड एवं प्रिंट।',
    fee: 50,
    feeNote: 'लेमिनेटेड प्रिंट शुल्क अतिरिक्त',
    processingTime: 'उसी दिन',
    documents: ['आधार कार्ड', 'खतौनी / ज़मीन के कागज़ (किसान हेतु)', 'राशन कार्ड'],
    featured: true,
    active: true,
    sortOrder: 7,
  },
  {
    title: 'परीक्षा, छात्रवृत्ति व नौकरी फॉर्म',
    subtitle: 'सरकारी भर्ती, प्रवेश एवं स्कॉलरशिप आवेदन',
    category: 'Online Forms',
    description:
      'बोर्ड/विश्वविद्यालय प्रवेश, छात्रवृत्ति, रेलवे, SSC, पुलिस तथा सभी प्रतियोगी परीक्षाओं के ऑनलाइन फॉर्म।',
    fee: 80,
    feeNote: 'परीक्षा शुल्क पोर्टल अनुसार अलग',
    processingTime: 'उसी दिन',
    documents: ['10वीं / 12वीं की अंकतालिका', 'आधार कार्ड', 'फोटो व हस्ताक्षर', 'जाति/आय प्रमाण पत्र'],
    featured: false,
    active: true,
    sortOrder: 8,
  },
  {
    title: 'पासपोर्ट फोटो, प्रिंट व लेमिनेशन',
    subtitle: 'तुरंत फोटो, फोटोकॉपी, स्कैन व रिज्यूमे',
    category: 'Print & Photo',
    description:
      'तुरंत पासपोर्ट साइज फोटो, ब्लैक/कलर प्रिंटआउट, डॉक्यूमेंट स्कैनिंग, PDF फाइल और लेमिनेशन सुविधा।',
    fee: 40,
    feeNote: '8 पासपोर्ट फोटो / प्रति पेज आधार',
    processingTime: '10 मिनट',
    documents: ['व्हाट्सएप पर फाइल या मूल दस्तावेज़'],
    featured: false,
    active: true,
    sortOrder: 9,
  },
];

export const STARTER_NOTICES: NoticeInput[] = [
  {
    title: 'पैन कार्ड – आधार कार्ड लिंक एवं सुधार सेवा चालू है',
    body: 'जिनका पैन अभी तक आधार से लिंक नहीं हुआ है या नाम/जन्म तिथि में अंतर है, वे केंद्र पर आकर तुरंत जांच व सुधार करवा सकते हैं।',
    dateLabel: 'आज का अपडेट',
    priority: 'urgent',
    linkUrl: '',
    active: true,
  },
  {
    title: 'पीएम-किसान e-KYC के लिए आधार कार्ड साथ लाएं',
    body: 'अगली किस्त समय से प्राप्त करने के लिए बायोमेट्रिक e-KYC अनिवार्य है। अपना मोबाइल नंबर और आधार कार्ड लेकर पधारें।',
    dateLabel: 'महत्वपूर्ण सूचना',
    priority: 'important',
    linkUrl: '',
    active: true,
  },
  {
    title: 'ऑनलाइन प्रिंट के लिए व्हाट्सएप पर PDF भेजें',
    body: 'समय बचाने के लिए अपने दस्तावेज़ सीधे केंद्र के व्हाट्सएप नंबर पर भेजकर तुरंत प्रिंटआउट प्राप्त कर सकते हैं।',
    dateLabel: 'केंद्र अपडेट',
    priority: 'normal',
    linkUrl: '',
    active: true,
  },
];

export const STARTER_FAQS: FaqInput[] = [
  {
    question: 'ऑनलाइन अनुरोध भेजने के बाद स्थिति (Status) कैसे जांचें?',
    answer:
      'फॉर्म जमा करते ही आपको JSK-XXXXXX जैसा एक ट्रैकिंग कोड मिलता है। वेबसाइट के "ट्रैक" अनुभाग में यह कोड डालकर आप लाइव स्थिति और केंद्र का संदेश देख सकते हैं।',
    sortOrder: 1,
    active: true,
  },
  {
    question: 'क्या मूल (Original) दस्तावेज़ साथ लाना ज़रूरी है?',
    answer:
      'प्रमाण पत्र और KYC कार्यों के लिए सत्यापन हेतु मूल आधार कार्ड, अंकतालिका या राशन कार्ड साथ लाना बेहतर होता है। हर सेवा के कार्ड में पूरी सूची दी गई है।',
    sortOrder: 2,
    active: true,
  },
  {
    question: 'क्या रविवार को केंद्र खुला रहता है?',
    answer:
      'ऊपरी सूचना पट्टी और संपर्क अनुभाग में केंद्र का लाइव समय और खुला/बंद स्टेटस हमेशा अपडेट रहता है। आने से पहले आप कॉल या व्हाट्सएप कर सकते हैं।',
    sortOrder: 3,
    active: true,
  },
  {
    question: 'भुगतान (Payment) किस माध्यम से किया जा सकता है?',
    answer:
      'केंद्र पर नकद (Cash) और सभी UPI ऐप (PhonePe, Google Pay, Paytm) द्वारा भुगतान स्वीकार किया जाता है। सरकारी शुल्क की रसीद हर आवेदन के साथ दी जाती है।',
    sortOrder: 4,
    active: true,
  },
];
