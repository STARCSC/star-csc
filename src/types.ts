import { Timestamp } from 'firebase/firestore';

export const PRIMARY_ADMIN_EMAIL = 'starcscsalepur@gmail.com';

export type CenterStatus = 'open' | 'break' | 'closed';

export type DefaultServiceCategory =
  | 'सरकारी सेवाएं'
  | 'e-District व लाइसेंस'
  | 'बैंकिंग व बीमा'
  | 'कृषि व योजनाएं'
  | 'शिक्षा एवं फॉर्म'
  | 'प्रिंटिंग व PVC कार्ड'
  | 'Identity & KYC'
  | 'Certificates'
  | 'Banking & Bills'
  | 'Online Forms'
  | 'Print & Photo';

export type ServiceCategory = DefaultServiceCategory | (string & {});

export const CSC_SERVICE_CATEGORIES: DefaultServiceCategory[] = [
  'सरकारी सेवाएं',
  'e-District व लाइसेंस',
  'बैंकिंग व बीमा',
  'कृषि व योजनाएं',
  'शिक्षा एवं फॉर्म',
  'प्रिंटिंग व PVC कार्ड',
];

export const SERVICE_CATEGORIES: DefaultServiceCategory[] = [
  'सरकारी सेवाएं',
  'e-District व लाइसेंस',
  'बैंकिंग व बीमा',
  'कृषि व योजनाएं',
  'शिक्षा एवं फॉर्म',
  'प्रिंटिंग व PVC कार्ड',
  'Identity & KYC',
  'Certificates',
  'Banking & Bills',
  'Online Forms',
  'Print & Photo',
];

export type NoticePriority = 'normal' | 'important' | 'urgent';

export type InquiryStatus =
  | 'pending'
  | 'in_progress'
  | 'approved'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type TrackingStepStatus = 'completed' | 'pending' | 'rejected';

export interface TrackingStepItem {
  label: string;
  status: TrackingStepStatus;
}

export const DEFAULT_TRACKING_STEP_KEYS: { key: InquiryStatus; label: string }[] = [
  { key: 'pending', label: 'प्राप्त' },
  { key: 'in_progress', label: 'कार्य जारी' },
  { key: 'approved', label: 'स्वीकृत' },
  { key: 'ready', label: 'तैयार है' },
  { key: 'completed', label: 'पूर्ण हुआ' },
];

export function buildDefaultTrackingSteps(status: InquiryStatus): TrackingStepItem[] {
  if (status === 'cancelled') {
    return DEFAULT_TRACKING_STEP_KEYS.map((s, idx) => ({
      label: s.label,
      status: idx === 0 ? 'completed' : idx === 1 ? 'rejected' : 'pending',
    }));
  }
  const currentIdx = DEFAULT_TRACKING_STEP_KEYS.findIndex((s) => s.key === status);
  return DEFAULT_TRACKING_STEP_KEYS.map((s, idx) => ({
    label: s.label,
    status: idx <= currentIdx ? 'completed' : 'pending',
  }));
}

export interface SiteSettings {
  shopName: string;
  regionalLabel: string;
  proprietorName: string;
  heroHeadline: string;
  heroDescription: string;
  heroCtaText: string;
  heroImageUrl: string;
  aboutText: string;
  centerStatus: CenterStatus;
  statusNote: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  cityDistrict: string;
  mapUrl: string;
  weekdayHours: string;
  sundayHours: string;
  footerDisclaimer: string;
  requireTrackingOtp?: boolean;
  updatedAt?: Timestamp;
}

export interface ServiceDocSpec {
  name: string;
  mandatory: boolean;
  allowUpload: boolean;
}

export interface ServiceCondition {
  label: string;
  fee: number;
  feeText: string;
  pdfCondition?: string;
  docs: ServiceDocSpec[];
}

export type ServiceCustomFieldType = 'text' | 'number' | 'tel' | 'textarea' | 'select';

export interface ServiceCustomField {
  id: string;
  label: string;
  type: ServiceCustomFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface ServiceItem {
  id: string;
  title: string;
  subtitle: string;
  category: ServiceCategory;
  pdfCategory?: string;
  description: string;
  fee: number;
  feeNote: string;
  processingTime: string;
  documents: string[];
  docSpecs?: ServiceDocSpec[];
  allowUpload?: boolean;
  allowQty?: boolean;
  qtyLabel?: string;
  defaultQty?: number;
  isBijliBill?: boolean;
  isRationCardService?: boolean;
  conditions?: ServiceCondition[];
  customFields?: ServiceCustomField[];
  featured: boolean;
  active: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceInput {
  title: string;
  subtitle: string;
  category: ServiceCategory;
  pdfCategory?: string;
  description: string;
  fee: number;
  feeNote: string;
  processingTime: string;
  documents: string[];
  docSpecs?: ServiceDocSpec[];
  allowUpload?: boolean;
  allowQty?: boolean;
  qtyLabel?: string;
  defaultQty?: number;
  isBijliBill?: boolean;
  isRationCardService?: boolean;
  conditions?: ServiceCondition[];
  customFields?: ServiceCustomField[];
  featured: boolean;
  active: boolean;
  sortOrder: number;
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  dateLabel: string;
  priority: NoticePriority;
  linkUrl: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NoticeInput {
  title: string;
  body: string;
  dateLabel: string;
  priority: NoticePriority;
  linkUrl: string;
  active: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FaqInput {
  question: string;
  answer: string;
  sortOrder: number;
  active: boolean;
}

export type PaymentMode = '' | 'cash' | 'upi';

export interface CustomerInquiry {
  id: string;
  trackingCode: string;
  customerName: string;
  phone: string;
  serviceId: string;
  serviceName: string;
  preferredSlot: string;
  message: string;
  status: InquiryStatus;
  publicNote: string;
  adminNote: string;
  downloadUrl?: string;
  downloadLabel?: string;
  officialTrackUrl?: string;
  showTrackUrlToCustomer?: boolean;
  paymentMode?: PaymentMode;
  paymentUtr?: string;
  paymentAmount?: number;
  docFee?: number;
  trackingSteps?: TrackingStepItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InquiryCreateInput {
  customerName: string;
  phone: string;
  serviceId: string;
  serviceName: string;
  preferredSlot: string;
  message: string;
}

export type TrackingFileMimeType =
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

export interface TrackingFileItem {
  id: string;
  label: string;
  fileName: string;
  mimeType: TrackingFileMimeType;
  sizeBytes: number;
  dataUrl?: string;
  downloadUrl?: string;
  storagePath?: string;
  uploadedAt?: Timestamp;
}

export interface TrackingStatus {
  trackingCode: string;
  inquiryId: string;
  customerName?: string;
  serviceName: string;
  status: InquiryStatus;
  publicNote: string;
  downloadUrl?: string;
  downloadLabel?: string;
  officialTrackUrl?: string;
  showTrackUrlToCustomer?: boolean;
  paymentMode?: PaymentMode;
  paymentUtr?: string;
  paymentAmount?: number;
  docFee?: number;
  trackingSteps?: TrackingStepItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  addedAt?: Timestamp;
}

export const GENERATED_IMAGES = {
  logo: '/src/assets/images/star_jan_seva_logo_1797870655081.jpg',
  heroCenter: '/src/assets/images/hero_jan_seva_center_1797863872345.jpg',
  identityDocs: '/src/assets/images/service_identity_docs_1797863872887.jpg',
  bankingDigital: '/src/assets/images/service_banking_digital_1797863872204.jpg',
  certificatesForms: '/src/assets/images/service_certificates_forms_1797863872451.jpg',
};

export const CATEGORY_LABELS_HI: Record<string, string> = {
  'सरकारी सेवाएं': 'सरकारी सेवाएं',
  'e-District व लाइसेंस': 'e-District व लाइसेंस',
  'बैंकिंग व बीमा': 'बैंकिंग व बीमा',
  'कृषि व योजनाएं': 'कृषि व योजनाएं',
  'शिक्षा एवं फॉर्म': 'शिक्षा एवं फॉर्म',
  'प्रिंटिंग व PVC कार्ड': 'प्रिंटिंग व PVC कार्ड',
  'Identity & KYC': 'पहचान एवं केवाईसी',
  Certificates: 'प्रमाण पत्र',
  'Banking & Bills': 'बैंकिंग एवं बिल',
  'Online Forms': 'ऑनलाइन फॉर्म',
  'Print & Photo': 'प्रिंट एवं फोटो',
};

export const PRIORITY_LABELS_HI: Record<NoticePriority, string> = {
  normal: 'सूचना',
  important: 'महत्वपूर्ण',
  urgent: 'अति आवश्यक',
};

export const INQUIRY_STATUS_META: Record<
  InquiryStatus,
  { label: string; labelHi: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'प्रतीक्षा में',
    labelHi: 'प्रतीक्षा में',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  in_progress: {
    label: 'कार्य जारी है',
    labelHi: 'कार्य जारी है',
    textClass: 'text-blue-800',
    bgClass: 'bg-blue-50 border-blue-200',
  },
  approved: {
    label: 'स्वीकृत (Approved)',
    labelHi: 'स्वीकृत (डाउनलोड उपलब्ध)',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-300',
  },
  ready: {
    label: 'तैयार है',
    labelHi: 'ले जाने के लिए तैयार',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  completed: {
    label: 'पूर्ण हुआ',
    labelHi: 'पूर्ण हुआ',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-200',
  },
  cancelled: {
    label: 'रद्द किया गया',
    labelHi: 'रद्द किया गया',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const CENTER_STATUS_META: Record<
  CenterStatus,
  { label: string; colorClass: string }
> = {
  open: { label: 'अभी खुला है', colorClass: 'text-emerald-700' },
  break: { label: 'छोटा अवकाश', colorClass: 'text-amber-700' },
  closed: { label: 'बंद है', colorClass: 'text-rose-700' },
};

// Validation bounds matching firebase-blueprint.json & firestore.rules verbatim
export const FIELD_LIMITS = {
  shopName: { min: 2, max: 80 },
  regionalLabel: { max: 120 },
  proprietorName: { max: 80 },
  heroHeadline: { min: 4, max: 140 },
  heroDescription: { max: 400 },
  heroCtaText: { min: 1, max: 40 },
  heroImageUrl: { max: 300 },
  aboutText: { max: 800 },
  statusNote: { max: 140 },
  phone: { max: 20 },
  whatsapp: { max: 20 },
  email: { max: 100 },
  address: { max: 240 },
  cityDistrict: { max: 100 },
  mapUrl: { max: 300 },
  weekdayHours: { max: 80 },
  sundayHours: { max: 80 },
  footerDisclaimer: { max: 240 },
  serviceTitle: { min: 2, max: 100 },
  serviceSubtitle: { max: 120 },
  serviceCategory: { min: 2, max: 60 },
  serviceDesc: { max: 400 },
  serviceFeeNote: { max: 120 },
  serviceProcessingTime: { max: 60 },
  serviceDocCount: 20,
  serviceDocLength: 120,
  serviceConditionCount: 10,
  serviceCustomFieldCount: 12,
  serviceQtyLabel: { max: 120 },
  noticeTitle: { min: 2, max: 140 },
  noticeBody: { max: 500 },
  noticeDateLabel: { max: 40 },
  noticeLinkUrl: { max: 300 },
  faqQuestion: { min: 4, max: 180 },
  faqAnswer: { min: 4, max: 600 },
  customerName: { min: 2, max: 80 },
  customerPhoneRegex: /^[0-9]{10}$/,
  trackingCodeRegex: /^[A-Za-z0-9][A-Za-z0-9_\-]{2,39}$/,
  preferredSlot: { max: 60 },
  message: { max: 500 },
  publicNote: { max: 50000 },
  adminNote: { max: 400 },
  downloadUrl: { max: 500 },
  downloadLabel: { max: 80 },
  officialTrackUrl: { max: 500 },
  paymentUtr: { max: 60 },
  trackingFileMaxCount: 5,
  trackingFileMaxBytes: 700000,
  trackingPdfMaxBytes: 70 * 1024 * 1024,
  trackingFileLabelMax: 80,
  trackingFileNameMax: 120,
};
