import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  STARTER_FAQS,
  STARTER_NOTICES,
  STARTER_SERVICES,
} from '../data/defaults';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { CSC_48_SERVICES } from '../data/cscServicesData';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  AdminUser,
  CustomerInquiry,
  FaqInput,
  FaqItem,
  FIELD_LIMITS,
  InquiryCreateInput,
  InquiryStatus,
  NoticeInput,
  NoticeItem,
  PaymentMode,
  ServiceCondition,
  ServiceCustomField,
  ServiceCustomFieldType,
  ServiceDocSpec,
  ServiceInput,
  ServiceItem,
  SiteSettings,
  TrackingFileItem,
  TrackingFileMimeType,
  TrackingStatus,
  TrackingStepItem,
  TrackingStepStatus,
} from '../types';

function cleanStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function cleanUrlOrPath(value: string, max: number): string {
  const trimmed = value.trim().slice(0, max);
  if (!trimmed) return '';
  if (/^(https:\/\/|http:\/\/|\/)/.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, max);
}

export function cleanDownloadUrl(value: string, max = FIELD_LIMITS.downloadUrl.max): string {
  const trimmed = value.trim().slice(0, max);
  if (!trimmed) return '';
  if (/^(https:\/\/|http:\/\/)/.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, max);
}

export function normalizeReferenceNumber(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\/\s]+/g, '-')
    .replace(/[^A-Z0-9_\-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function generateTrackingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(Math.random() * chars.length);
    suffix += chars[idx];
  }
  return `JSK-${suffix}`;
}

export function normalizeDigits(input: string): string {
  return String(input || '').replace(/[\u0966-\u096F]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x0966)
  );
}

export function sanitizeIndianPhone(input: string): string {
  const digits = normalizeDigits(input).replace(/\D/g, '');
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

export function formatWhatsAppNumber(input: string): string {
  const digits = normalizeDigits(input).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

// -----------------------------------------------------------------------------
// Admin Access Check
// -----------------------------------------------------------------------------
export async function checkAdminDocExists(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    // Non-admin trying to inspect an absent doc can return permission-denied in rare states
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdminUser, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUser(
  uid: string,
  email: string,
  displayName: string
): Promise<void> {
  const cleanUid = uid.trim();
  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(cleanUid)) {
    throw new Error('Invalid Firebase UID format.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanStr(email, 120),
      displayName: cleanStr(displayName, 80),
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Site Settings (settings/site)
// -----------------------------------------------------------------------------
export function subscribeSiteSettings(
  onData: (settings: SiteSettings) => void
): Unsubscribe {
  const path = 'settings/site';
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_SITE_SETTINGS, ...(snap.data() as Partial<SiteSettings>) });
      } else {
        onData(DEFAULT_SITE_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'settings/site';
  const payload = {
    shopName: cleanStr(settings.shopName, FIELD_LIMITS.shopName.max) || 'Star Jan Seva Kendra',
    regionalLabel: cleanStr(settings.regionalLabel, FIELD_LIMITS.regionalLabel.max),
    proprietorName: cleanStr(settings.proprietorName, FIELD_LIMITS.proprietorName.max),
    heroHeadline:
      cleanStr(settings.heroHeadline, FIELD_LIMITS.heroHeadline.max) ||
      DEFAULT_SITE_SETTINGS.heroHeadline,
    heroDescription: cleanStr(settings.heroDescription, FIELD_LIMITS.heroDescription.max),
    heroCtaText: cleanStr(settings.heroCtaText, FIELD_LIMITS.heroCtaText.max) || 'Request Service',
    heroImageUrl:
      cleanUrlOrPath(settings.heroImageUrl, FIELD_LIMITS.heroImageUrl.max) ||
      DEFAULT_SITE_SETTINGS.heroImageUrl,
    aboutText: cleanStr(settings.aboutText, FIELD_LIMITS.aboutText.max),
    centerStatus: settings.centerStatus,
    statusNote: cleanStr(settings.statusNote, FIELD_LIMITS.statusNote.max),
    phone: cleanStr(settings.phone, FIELD_LIMITS.phone.max),
    whatsapp: cleanStr(settings.whatsapp, FIELD_LIMITS.whatsapp.max),
    email: cleanStr(settings.email, FIELD_LIMITS.email.max),
    address: cleanStr(settings.address, FIELD_LIMITS.address.max),
    cityDistrict: cleanStr(settings.cityDistrict, FIELD_LIMITS.cityDistrict.max),
    mapUrl: cleanUrlOrPath(settings.mapUrl, FIELD_LIMITS.mapUrl.max),
    weekdayHours: cleanStr(settings.weekdayHours, FIELD_LIMITS.weekdayHours.max),
    sundayHours: cleanStr(settings.sundayHours, FIELD_LIMITS.sundayHours.max),
    footerDisclaimer: cleanStr(settings.footerDisclaimer, FIELD_LIMITS.footerDisclaimer.max),
    requireTrackingOtp: Boolean(settings.requireTrackingOtp),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'site'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCenterStatusQuick(
  current: SiteSettings,
  status: SiteSettings['centerStatus'],
  statusNote: string
): Promise<void> {
  await saveSiteSettings({
    ...current,
    centerStatus: status,
    statusNote,
  });
}

// -----------------------------------------------------------------------------
// Services CRUD
// -----------------------------------------------------------------------------
function normalizeDocSpecs(specs?: ServiceDocSpec[]): ServiceDocSpec[] {
  if (!Array.isArray(specs)) return [];
  return specs
    .map((d) => ({
      name: cleanStr(String(d?.name || ''), FIELD_LIMITS.serviceDocLength),
      mandatory: d?.mandatory !== false,
      allowUpload: d?.allowUpload !== false,
    }))
    .filter((d) => d.name.length > 0)
    .slice(0, FIELD_LIMITS.serviceDocCount);
}

function normalizeConditions(conds?: ServiceCondition[]): ServiceCondition[] {
  if (!Array.isArray(conds)) return [];
  return conds
    .map((c) => {
      const fee = Number.isFinite(c?.fee) ? Math.max(0, Math.min(100000, Math.round(Number(c.fee)))) : 0;
      return {
        label: cleanStr(String(c?.label || ''), 160),
        fee,
        feeText: cleanStr(String(c?.feeText || `${fee} रुपये`), 100),
        pdfCondition: cleanStr(String(c?.pdfCondition || ''), 120),
        docs: normalizeDocSpecs(c?.docs),
      };
    })
    .filter((c) => c.label.length > 0)
    .slice(0, FIELD_LIMITS.serviceConditionCount);
}

const VALID_CUSTOM_FIELD_TYPES: ServiceCustomFieldType[] = [
  'text',
  'number',
  'tel',
  'textarea',
  'select',
];

function normalizeCustomFields(fields?: ServiceCustomField[]): ServiceCustomField[] {
  if (!Array.isArray(fields)) return [];
  return fields
    .map((f, idx) => {
      const type = VALID_CUSTOM_FIELD_TYPES.includes(f?.type) ? f.type : 'text';
      const options = Array.isArray(f?.options)
        ? f.options.map((o) => cleanStr(String(o || ''), 80)).filter(Boolean).slice(0, 20)
        : [];
      return {
        id: cleanStr(String(f?.id || `field_${idx + 1}`), 40).replace(/[^a-zA-Z0-9_\-]/g, '') || `field_${idx + 1}`,
        label: cleanStr(String(f?.label || ''), 100),
        type,
        required: Boolean(f?.required),
        placeholder: cleanStr(String(f?.placeholder || ''), 120),
        options,
      };
    })
    .filter((f) => f.label.length > 0)
    .slice(0, FIELD_LIMITS.serviceCustomFieldCount);
}

function normalizeServiceInput(input: ServiceInput) {
  const cleanDocSpecs = normalizeDocSpecs(input.docSpecs);
  const rawDocs = Array.isArray(input.documents) && input.documents.length > 0
    ? input.documents
    : cleanDocSpecs.map((d) => d.name);

  const cleanDocs = rawDocs
    .map((d) => cleanStr(d, FIELD_LIMITS.serviceDocLength))
    .filter((d) => d.length > 0)
    .slice(0, FIELD_LIMITS.serviceDocCount);

  const fee = Number.isFinite(input.fee) ? Math.max(0, Math.min(100000, Math.round(input.fee))) : 0;
  const sortOrder = Number.isFinite(input.sortOrder)
    ? Math.max(0, Math.min(10000, Math.round(input.sortOrder)))
    : 1;
  const defaultQty = Number.isFinite(input.defaultQty)
    ? Math.max(1, Math.min(1000, Math.round(Number(input.defaultQty))))
    : 1;

  const base: Record<string, unknown> = {
    title: cleanStr(input.title, FIELD_LIMITS.serviceTitle.max),
    subtitle: cleanStr(input.subtitle, FIELD_LIMITS.serviceSubtitle.max),
    category: cleanStr(input.category, FIELD_LIMITS.serviceCategory.max) || 'सरकारी सेवाएं',
    pdfCategory: cleanStr(input.pdfCategory || '', 60),
    description: cleanStr(input.description, FIELD_LIMITS.serviceDesc.max),
    fee,
    feeNote: cleanStr(input.feeNote, FIELD_LIMITS.serviceFeeNote.max),
    processingTime: cleanStr(input.processingTime, FIELD_LIMITS.serviceProcessingTime.max),
    documents: cleanDocs,
    docSpecs: cleanDocSpecs.length > 0
      ? cleanDocSpecs
      : cleanDocs.map((name) => ({ name, mandatory: true, allowUpload: input.allowUpload !== false })),
    allowUpload: input.allowUpload !== false,
    allowQty: Boolean(input.allowQty),
    qtyLabel: cleanStr(input.qtyLabel || '', FIELD_LIMITS.serviceQtyLabel.max),
    defaultQty,
    isBijliBill: Boolean(input.isBijliBill),
    isRationCardService: Boolean(input.isRationCardService),
    conditions: normalizeConditions(input.conditions),
    customFields: normalizeCustomFields(input.customFields),
    featured: Boolean(input.featured),
    active: Boolean(input.active),
    sortOrder,
  };

  return base;
}

export async function fetchPublicServices(): Promise<ServiceItem[]> {
  const path = 'services';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllServicesAdmin(): Promise<ServiceItem[]> {
  const path = 'services';
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createService(input: ServiceInput): Promise<string> {
  const path = 'services';
  try {
    const ref = await addDoc(collection(db, path), {
      ...normalizeServiceInput(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateService(id: string, input: ServiceInput): Promise<void> {
  const path = `services/${id}`;
  try {
    await updateDoc(doc(db, 'services', id), {
      ...normalizeServiceInput(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteService(id: string): Promise<void> {
  const path = `services/${id}`;
  try {
    await deleteDoc(doc(db, 'services', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Notices CRUD
// -----------------------------------------------------------------------------
function normalizeNoticeInput(input: NoticeInput) {
  return {
    title: cleanStr(input.title, FIELD_LIMITS.noticeTitle.max),
    body: cleanStr(input.body, FIELD_LIMITS.noticeBody.max),
    dateLabel: cleanStr(input.dateLabel, FIELD_LIMITS.noticeDateLabel.max),
    priority: input.priority,
    linkUrl: cleanUrlOrPath(input.linkUrl, FIELD_LIMITS.noticeLinkUrl.max),
    active: Boolean(input.active),
  };
}

export async function fetchPublicNotices(): Promise<NoticeItem[]> {
  const path = 'notices';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, 'id'>) }))
      .sort((a, b) => {
        const order = { urgent: 0, important: 1, normal: 2 };
        return order[a.priority] - order[b.priority];
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllNoticesAdmin(): Promise<NoticeItem[]> {
  const path = 'notices';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, 'id'>) }))
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNotice(input: NoticeInput): Promise<string> {
  const path = 'notices';
  try {
    const ref = await addDoc(collection(db, path), {
      ...normalizeNoticeInput(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNotice(id: string, input: NoticeInput): Promise<void> {
  const path = `notices/${id}`;
  try {
    await updateDoc(doc(db, 'notices', id), {
      ...normalizeNoticeInput(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotice(id: string): Promise<void> {
  const path = `notices/${id}`;
  try {
    await deleteDoc(doc(db, 'notices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// FAQs CRUD
// -----------------------------------------------------------------------------
function normalizeFaqInput(input: FaqInput) {
  const sortOrder = Number.isFinite(input.sortOrder)
    ? Math.max(0, Math.min(10000, Math.round(input.sortOrder)))
    : 1;
  return {
    question: cleanStr(input.question, FIELD_LIMITS.faqQuestion.max),
    answer: cleanStr(input.answer, FIELD_LIMITS.faqAnswer.max),
    sortOrder,
    active: Boolean(input.active),
  };
}

export async function fetchPublicFaqs(): Promise<FaqItem[]> {
  const path = 'faqs';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllFaqsAdmin(): Promise<FaqItem[]> {
  const path = 'faqs';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFaq(input: FaqInput): Promise<string> {
  const path = 'faqs';
  try {
    const ref = await addDoc(collection(db, path), {
      ...normalizeFaqInput(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFaq(id: string, input: FaqInput): Promise<void> {
  const path = `faqs/${id}`;
  try {
    await updateDoc(doc(db, 'faqs', id), {
      ...normalizeFaqInput(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFaq(id: string): Promise<void> {
  const path = `faqs/${id}`;
  try {
    await deleteDoc(doc(db, 'faqs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Customer Inquiries (PII) + Public Non-PII Tracking Mirror (Atomic Batch)
// -----------------------------------------------------------------------------
const MAX_CODES_PER_PHONE = 50;

async function readExistingPhoneCodes(
  cleanPhone: string
): Promise<{ exists: boolean; codes: string[] }> {
  if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) {
    return { exists: false, codes: [] };
  }
  try {
    const snap = await getDoc(doc(db, 'trackingByPhone', cleanPhone));
    if (!snap.exists()) return { exists: false, codes: [] };
    const raw = (snap.data() as { trackingCodes?: unknown }).trackingCodes;
    const codes = Array.isArray(raw)
      ? raw.filter(
          (c): c is string => typeof c === 'string' && FIELD_LIMITS.trackingCodeRegex.test(c)
        )
      : [];
    return { exists: true, codes };
  } catch {
    return { exists: false, codes: [] };
  }
}

export async function submitCustomerInquiry(
  input: InquiryCreateInput
): Promise<{ inquiryId: string; trackingCode: string }> {
  const cleanName = cleanStr(input.customerName, FIELD_LIMITS.customerName.max);
  const cleanPhone = sanitizeIndianPhone(input.phone);
  const cleanServiceId = cleanStr(input.serviceId, 128).replace(/[^a-zA-Z0-9_\-]/g, '');
  const cleanServiceName = cleanStr(input.serviceName, 100) || 'अन्य सेवा / सामान्य पूछताछ';
  const cleanSlot = cleanStr(input.preferredSlot, FIELD_LIMITS.preferredSlot.max);
  const cleanMessage = cleanStr(input.message, FIELD_LIMITS.message.max);

  if (cleanName.length < FIELD_LIMITS.customerName.min) {
    throw new Error('कृपया अपना सही नाम लिखें (कम से कम 2 अक्षर)।');
  }
  if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) {
    throw new Error('कृपया 10 अंकों का सही मोबाइल नंबर डालें।');
  }

  const inquiryRef = doc(collection(db, 'inquiries'));
  const trackingCode = generateTrackingCode();
  const trackingRef = doc(db, 'tracking', trackingCode);
  const phoneIndex = await readExistingPhoneCodes(cleanPhone);

  const batch = writeBatch(db);
  batch.set(inquiryRef, {
    trackingCode,
    customerName: cleanName,
    phone: cleanPhone,
    serviceId: cleanServiceId,
    serviceName: cleanServiceName,
    preferredSlot: cleanSlot,
    message: cleanMessage,
    status: 'pending',
    publicNote: '',
    adminNote: '',
    downloadUrl: '',
    downloadLabel: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(trackingRef, {
    inquiryId: inquiryRef.id,
    customerName: cleanName,
    serviceName: cleanServiceName,
    status: 'pending',
    publicNote: '',
    downloadUrl: '',
    downloadLabel: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (!phoneIndex.codes.includes(trackingCode) && phoneIndex.codes.length < MAX_CODES_PER_PHONE) {
    const phoneIndexRef = doc(db, 'trackingByPhone', cleanPhone);
    if (phoneIndex.exists) {
      batch.update(phoneIndexRef, {
        trackingCodes: [...phoneIndex.codes, trackingCode],
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(phoneIndexRef, {
        trackingCodes: [trackingCode],
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return { inquiryId: inquiryRef.id, trackingCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inquiries/${inquiryRef.id}`);
  }
}

export async function lookupTrackingStatus(rawCode: string): Promise<TrackingStatus | null> {
  const code = normalizeReferenceNumber(rawCode);
  if (!FIELD_LIMITS.trackingCodeRegex.test(code)) {
    throw new Error('सही आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या डालें (कम से कम 3 अक्षर/अंक)।');
  }
  const path = `tracking/${code}`;
  try {
    const snap = await getDoc(doc(db, 'tracking', code));
    if (!snap.exists()) return null;
    return {
      trackingCode: snap.id,
      ...(snap.data() as Omit<TrackingStatus, 'trackingCode'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function lookupTrackingByPhone(rawPhone: string): Promise<TrackingStatus[]> {
  const cleanPhone = sanitizeIndianPhone(rawPhone);
  if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) {
    throw new Error('कृपया 10 अंकों का सही मोबाइल नंबर डालें।');
  }
  const path = `trackingByPhone/${cleanPhone}`;
  try {
    const indexSnap = await getDoc(doc(db, 'trackingByPhone', cleanPhone));
    if (!indexSnap.exists()) return [];
    const rawCodes = (indexSnap.data() as { trackingCodes?: unknown }).trackingCodes;
    const codes = Array.isArray(rawCodes)
      ? Array.from(
          new Set(
            rawCodes.filter(
              (c): c is string => typeof c === 'string' && FIELD_LIMITS.trackingCodeRegex.test(c)
            )
          )
        ).slice(0, MAX_CODES_PER_PHONE)
      : [];
    if (codes.length === 0) return [];

    const settled = await Promise.allSettled(
      codes.map((code) => getDoc(doc(db, 'tracking', code)))
    );
    const items: TrackingStatus[] = [];
    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value.exists()) {
        items.push({
          trackingCode: res.value.id,
          ...(res.value.data() as Omit<TrackingStatus, 'trackingCode'>),
        });
      }
    }
    return items.sort((a, b) => {
      const ta = a.updatedAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
      const tb = b.updatedAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncAllTrackingByPhoneAdmin(
  inquiries: CustomerInquiry[],
  options?: { onlyMissing?: boolean }
): Promise<{ phonesSynced: number; codesLinked: number }> {
  const onlyMissing = options?.onlyMissing === true;
  const byPhone = new Map<string, string[]>();
  const sorted = [...inquiries].sort((a, b) => {
    const ta = a.createdAt?.toMillis() ?? 0;
    const tb = b.createdAt?.toMillis() ?? 0;
    return tb - ta;
  });

  for (const inq of sorted) {
    const cleanPhone = sanitizeIndianPhone(inq.phone || '');
    const code = normalizeReferenceNumber(inq.trackingCode || '');
    if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) continue;
    if (!FIELD_LIMITS.trackingCodeRegex.test(code)) continue;
    const list = byPhone.get(cleanPhone) || [];
    if (!list.includes(code) && list.length < MAX_CODES_PER_PHONE) {
      list.push(code);
      byPhone.set(cleanPhone, list);
    }
  }

  let entries = Array.from(byPhone.entries());

  // When running automatically, check existing index docs and only write missing or outdated ones
  if (onlyMissing && entries.length > 0) {
    const toWrite: [string, string[]][] = [];
    const CHECK_CHUNK = 25;
    for (let i = 0; i < entries.length; i += CHECK_CHUNK) {
      const slice = entries.slice(i, i + CHECK_CHUNK);
      const checks = await Promise.allSettled(
        slice.map(([phone]) => getDoc(doc(db, 'trackingByPhone', phone)))
      );
      checks.forEach((res, idx) => {
        const [phone, desiredCodes] = slice[idx];
        if (res.status !== 'fulfilled' || !res.value.exists()) {
          toWrite.push([phone, desiredCodes]);
          return;
        }
        const raw = (res.value.data() as { trackingCodes?: unknown }).trackingCodes;
        const existingSet = new Set(
          Array.isArray(raw) ? raw.filter((c): c is string => typeof c === 'string') : []
        );
        const missingAny = desiredCodes.some((c) => !existingSet.has(c));
        if (missingAny) {
          const merged = Array.from(new Set([...desiredCodes, ...existingSet])).slice(
            0,
            MAX_CODES_PER_PHONE
          );
          toWrite.push([phone, merged]);
        }
      });
    }
    entries = toWrite;
  }

  let codesLinked = 0;
  const CHUNK_SIZE = 200;

  try {
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunk = entries.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const [phone, codes] of chunk) {
        batch.set(doc(db, 'trackingByPhone', phone), {
          trackingCodes: codes,
          updatedAt: serverTimestamp(),
        });
        codesLinked += codes.length;
      }
      await batch.commit();
    }
    return { phonesSynced: entries.length, codesLinked };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'trackingByPhone');
  }
}

export async function backfillTrackingCustomerNamesAdmin(
  inquiries: CustomerInquiry[]
): Promise<number> {
  const candidates = inquiries.filter((inq) => {
    const code = normalizeReferenceNumber(inq.trackingCode || '');
    const name = cleanStr(inq.customerName || '', FIELD_LIMITS.customerName.max);
    return FIELD_LIMITS.trackingCodeRegex.test(code) && name.length >= 1;
  });
  if (candidates.length === 0) return 0;

  const updates: { code: string; customerName: string }[] = [];
  const CHECK_CHUNK = 25;
  for (let i = 0; i < candidates.length; i += CHECK_CHUNK) {
    const slice = candidates.slice(i, i + CHECK_CHUNK);
    const checks = await Promise.allSettled(
      slice.map((inq) => getDoc(doc(db, 'tracking', normalizeReferenceNumber(inq.trackingCode))))
    );
    checks.forEach((res, idx) => {
      if (res.status !== 'fulfilled' || !res.value.exists()) return;
      const existingName = (res.value.data() as { customerName?: unknown }).customerName;
      const desiredName = cleanStr(slice[idx].customerName || '', FIELD_LIMITS.customerName.max);
      if (typeof existingName !== 'string' || existingName.trim() === '') {
        updates.push({
          code: normalizeReferenceNumber(slice[idx].trackingCode),
          customerName: desiredName,
        });
      }
    });
  }

  if (updates.length === 0) return 0;

  const WRITE_CHUNK = 200;
  try {
    for (let i = 0; i < updates.length; i += WRITE_CHUNK) {
      const chunk = updates.slice(i, i + WRITE_CHUNK);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.update(doc(db, 'tracking', item.code), {
          customerName: item.customerName,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return updates.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tracking');
  }
}

export async function fetchAllInquiriesAdmin(): Promise<CustomerInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerInquiry, 'id'>) }))
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryAdmin(
  inquiry: CustomerInquiry,
  updates: {
    serviceId?: string;
    serviceName?: string;
    status: InquiryStatus;
    publicNote: string;
    adminNote: string;
    preferredSlot: string;
    downloadUrl: string;
    downloadLabel: string;
    officialTrackUrl?: string;
    showTrackUrlToCustomer?: boolean;
    paymentMode?: PaymentMode;
    paymentUtr?: string;
    paymentAmount?: number;
    docFee?: number;
    trackingSteps?: TrackingStepItem[];
  }
): Promise<void> {
  const cleanPublicNote = cleanStr(updates.publicNote, FIELD_LIMITS.publicNote.max);
  const cleanAdminNote = cleanStr(updates.adminNote, FIELD_LIMITS.adminNote.max);
  const cleanSlot = cleanStr(updates.preferredSlot, FIELD_LIMITS.preferredSlot.max);
  const cleanServiceId =
    updates.serviceId !== undefined
      ? cleanStr(updates.serviceId, 128).replace(/[^a-zA-Z0-9_\-]/g, '')
      : inquiry.serviceId;
  const cleanServiceName =
    updates.serviceName !== undefined
      ? cleanStr(updates.serviceName, 100) || inquiry.serviceName
      : inquiry.serviceName;
  const safeDownloadUrl = cleanDownloadUrl(updates.downloadUrl, FIELD_LIMITS.downloadUrl.max);
  const cleanDownloadLabel = cleanStr(updates.downloadLabel, FIELD_LIMITS.downloadLabel.max);
  const safeOfficialTrackUrl = cleanDownloadUrl(
    updates.officialTrackUrl || '',
    FIELD_LIMITS.officialTrackUrl.max
  );
  const showTrackUrlToCustomer = Boolean(updates.showTrackUrlToCustomer && safeOfficialTrackUrl);
  const paymentMode: PaymentMode =
    updates.paymentMode === 'cash' || updates.paymentMode === 'upi' ? updates.paymentMode : '';
  const paymentUtr =
    paymentMode === 'upi' ? cleanStr(updates.paymentUtr || '', FIELD_LIMITS.paymentUtr.max) : '';
  const paymentAmount = Number.isFinite(updates.paymentAmount)
    ? Math.max(0, Math.min(100000, Math.round(updates.paymentAmount as number)))
    : 0;
  const docFee = Number.isFinite(updates.docFee)
    ? Math.max(0, Math.min(100000, Math.round(updates.docFee as number)))
    : 0;
  const validStepStatuses: TrackingStepStatus[] = ['completed', 'pending', 'rejected'];
  const trackingSteps: TrackingStepItem[] = Array.isArray(updates.trackingSteps)
    ? updates.trackingSteps
        .map((st) => ({
          label: cleanStr(String(st?.label || ''), 60),
          status: validStepStatuses.includes(st?.status) ? st.status : ('pending' as TrackingStepStatus),
        }))
        .filter((st) => st.label.length > 0)
        .slice(0, 10)
    : [];

  if (paymentMode === 'upi' && paymentUtr.length < 4) {
    throw new Error('कृपया UPI भुगतान के लिए सही UTR / ट्रांज़ैक्शन नंबर डालें।');
  }

  const cleanPhone = sanitizeIndianPhone(inquiry.phone || '');
  const phoneIndex = await readExistingPhoneCodes(cleanPhone);

  const batch = writeBatch(db);
  batch.update(doc(db, 'inquiries', inquiry.id), {
    serviceId: cleanServiceId,
    serviceName: cleanServiceName,
    status: updates.status,
    publicNote: cleanPublicNote,
    adminNote: cleanAdminNote,
    preferredSlot: cleanSlot,
    downloadUrl: safeDownloadUrl,
    downloadLabel: cleanDownloadLabel,
    officialTrackUrl: safeOfficialTrackUrl,
    showTrackUrlToCustomer,
    paymentMode,
    paymentUtr,
    paymentAmount,
    docFee,
    trackingSteps,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'tracking', inquiry.trackingCode), {
    customerName: cleanStr(inquiry.customerName || '', FIELD_LIMITS.customerName.max),
    serviceName: cleanServiceName,
    status: updates.status,
    publicNote: cleanPublicNote,
    downloadUrl: safeDownloadUrl,
    downloadLabel: cleanDownloadLabel,
    officialTrackUrl: showTrackUrlToCustomer ? safeOfficialTrackUrl : '',
    showTrackUrlToCustomer,
    paymentMode,
    paymentUtr,
    paymentAmount,
    docFee,
    trackingSteps,
    updatedAt: serverTimestamp(),
  });

  if (
    FIELD_LIMITS.customerPhoneRegex.test(cleanPhone) &&
    !phoneIndex.codes.includes(inquiry.trackingCode)
  ) {
    const nextCodes = [inquiry.trackingCode, ...phoneIndex.codes].slice(0, MAX_CODES_PER_PHONE);
    batch.set(doc(db, 'trackingByPhone', cleanPhone), {
      trackingCodes: nextCodes,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inquiries/${inquiry.id}`);
  }
}

export async function createInquiryAdmin(input: {
  trackingCode?: string;
  customerName: string;
  phone: string;
  serviceId: string;
  serviceName: string;
  preferredSlot: string;
  message: string;
  status: InquiryStatus;
  publicNote: string;
  adminNote: string;
  downloadUrl: string;
  downloadLabel: string;
  officialTrackUrl?: string;
  showTrackUrlToCustomer?: boolean;
  paymentMode?: PaymentMode;
  paymentUtr?: string;
  paymentAmount?: number;
  docFee?: number;
  trackingSteps?: TrackingStepItem[];
}): Promise<{ inquiryId: string; trackingCode: string }> {
  const cleanName = cleanStr(input.customerName, FIELD_LIMITS.customerName.max);
  const cleanPhone = sanitizeIndianPhone(input.phone);
  const cleanServiceId = cleanStr(input.serviceId, 128).replace(/[^a-zA-Z0-9_\-]/g, '');
  const cleanServiceName = cleanStr(input.serviceName, 100) || 'अन्य सेवा / सामान्य पूछताछ';
  const cleanSlot = cleanStr(input.preferredSlot, FIELD_LIMITS.preferredSlot.max);
  const cleanMessage = cleanStr(input.message, FIELD_LIMITS.message.max);
  const cleanPublicNote = cleanStr(input.publicNote, FIELD_LIMITS.publicNote.max);
  const cleanAdminNote = cleanStr(input.adminNote, FIELD_LIMITS.adminNote.max);
  const safeDownloadUrl = cleanDownloadUrl(input.downloadUrl, FIELD_LIMITS.downloadUrl.max);
  const cleanDownloadLabel = cleanStr(input.downloadLabel, FIELD_LIMITS.downloadLabel.max);
  const safeOfficialTrackUrl = cleanDownloadUrl(
    input.officialTrackUrl || '',
    FIELD_LIMITS.officialTrackUrl.max
  );
  const showTrackUrlToCustomer = Boolean(input.showTrackUrlToCustomer && safeOfficialTrackUrl);
  const paymentMode: PaymentMode =
    input.paymentMode === 'cash' || input.paymentMode === 'upi' ? input.paymentMode : '';
  const paymentUtr =
    paymentMode === 'upi' ? cleanStr(input.paymentUtr || '', FIELD_LIMITS.paymentUtr.max) : '';
  const paymentAmount = Number.isFinite(input.paymentAmount)
    ? Math.max(0, Math.min(100000, Math.round(input.paymentAmount as number)))
    : 0;
  const docFee = Number.isFinite(input.docFee)
    ? Math.max(0, Math.min(100000, Math.round(input.docFee as number)))
    : 0;
  const validStepStatuses: TrackingStepStatus[] = ['completed', 'pending', 'rejected'];
  const trackingSteps: TrackingStepItem[] = Array.isArray(input.trackingSteps)
    ? input.trackingSteps
        .map((st) => ({
          label: cleanStr(String(st?.label || ''), 60),
          status: validStepStatuses.includes(st?.status) ? st.status : ('pending' as TrackingStepStatus),
        }))
        .filter((st) => st.label.length > 0)
        .slice(0, 10)
    : [];

  if (cleanName.length < FIELD_LIMITS.customerName.min) {
    throw new Error('कृपया ग्राहक का सही नाम लिखें (कम से कम 2 अक्षर)।');
  }
  if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) {
    throw new Error('कृपया 10 अंकों का सही मोबाइल नंबर डालें।');
  }
  if (paymentMode === 'upi' && paymentUtr.length < 4) {
    throw new Error('कृपया UPI भुगतान के लिए सही UTR / ट्रांज़ैक्शन नंबर डालें।');
  }

  const desiredCode = normalizeReferenceNumber(input.trackingCode || '');
  if (!desiredCode) {
    throw new Error('कृपया आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या लिखें।');
  }
  if (!FIELD_LIMITS.trackingCodeRegex.test(desiredCode)) {
    throw new Error(
      'संख्या में कम से कम 3 और अधिकतम 40 अक्षर/अंक (- या _ सहित) होने चाहिए।'
    );
  }

  // Prevent overwriting an existing record
  const existingTrack = await getDoc(doc(db, 'tracking', desiredCode));
  if (existingTrack.exists()) {
    throw new Error(`आवेदन संख्या ${desiredCode} पहले से मौजूद है। कृपया दूसरी संख्या लिखें।`);
  }

  const inquiryRef = doc(collection(db, 'inquiries'));
  const trackingRef = doc(db, 'tracking', desiredCode);
  const phoneIndex = await readExistingPhoneCodes(cleanPhone);

  const batch = writeBatch(db);
  batch.set(inquiryRef, {
    trackingCode: desiredCode,
    customerName: cleanName,
    phone: cleanPhone,
    serviceId: cleanServiceId,
    serviceName: cleanServiceName,
    preferredSlot: cleanSlot,
    message: cleanMessage,
    status: input.status,
    publicNote: cleanPublicNote,
    adminNote: cleanAdminNote,
    downloadUrl: safeDownloadUrl,
    downloadLabel: cleanDownloadLabel,
    officialTrackUrl: safeOfficialTrackUrl,
    showTrackUrlToCustomer,
    paymentMode,
    paymentUtr,
    paymentAmount,
    docFee,
    trackingSteps,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(trackingRef, {
    inquiryId: inquiryRef.id,
    customerName: cleanName,
    serviceName: cleanServiceName,
    status: input.status,
    publicNote: cleanPublicNote,
    downloadUrl: safeDownloadUrl,
    downloadLabel: cleanDownloadLabel,
    officialTrackUrl: showTrackUrlToCustomer ? safeOfficialTrackUrl : '',
    showTrackUrlToCustomer,
    paymentMode,
    paymentUtr,
    paymentAmount,
    docFee,
    trackingSteps,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (!phoneIndex.codes.includes(desiredCode)) {
    const nextCodes = [desiredCode, ...phoneIndex.codes].slice(0, MAX_CODES_PER_PHONE);
    batch.set(doc(db, 'trackingByPhone', cleanPhone), {
      trackingCodes: nextCodes,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { inquiryId: inquiryRef.id, trackingCode: desiredCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inquiries/${inquiryRef.id}`);
  }
}

export const AUTO_COMPRESS_TARGET_BYTES = 500 * 1024;

export interface PreparedTrackingFile {
  label: string;
  fileName: string;
  mimeType: TrackingFileMimeType;
  sizeBytes: number;
  originalSizeBytes?: number;
  wasCompressed?: boolean;
  dataUrl?: string;
  rawFile?: File;
  useStorage?: boolean;
}

const ALLOWED_FILE_MIMES: TrackingFileMimeType[] = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('फ़ाइल पढ़ी नहीं जा सकी।'));
    reader.readAsDataURL(file);
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function compressImageFile(file: File, maxDim = 1600): Promise<{ dataUrl: string; mimeType: TrackingFileMimeType; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('फ़ोटो कंप्रेस नहीं हो सकी।'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      // Prefer <= 500 KB for crisp, fast uploads; allow up to 700 KB hard ceiling if very detailed
      const qualities = [0.86, 0.78, 0.68, 0.56, 0.44];
      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        const bytes = estimateBase64Bytes(dataUrl);
        if (bytes <= AUTO_COMPRESS_TARGET_BYTES) {
          resolve({ dataUrl, mimeType: 'image/jpeg', sizeBytes: bytes });
          return;
        }
      }
      // Gentle downscale passes to hit <= 500 KB
      for (const factor of [0.78, 0.62, 0.48]) {
        canvas.width = Math.max(160, Math.round(width * factor));
        canvas.height = Math.max(160, Math.round(height * factor));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const q of [0.76, 0.62, 0.48]) {
          const dataUrl = canvas.toDataURL('image/jpeg', q);
          const bytes = estimateBase64Bytes(dataUrl);
          if (bytes <= AUTO_COMPRESS_TARGET_BYTES) {
            resolve({ dataUrl, mimeType: 'image/jpeg', sizeBytes: bytes });
            return;
          }
        }
      }
      const fallbackUrl = canvas.toDataURL('image/jpeg', 0.42);
      const fallbackBytes = estimateBase64Bytes(fallbackUrl);
      if (fallbackBytes <= FIELD_LIMITS.trackingFileMaxBytes) {
        resolve({ dataUrl: fallbackUrl, mimeType: 'image/jpeg', sizeBytes: fallbackBytes });
      } else {
        reject(new Error('यह फ़ोटो बहुत बड़ी है। कृपया छोटी या कंप्रेस्ड फ़ोटो चुनें।'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('फ़ोटो लोड नहीं हो सकी।'));
    };
    img.src = objectUrl;
  });
}

export async function prepareTrackingFile(
  file: File,
  rawLabel: string,
  onProgress?: (percent: number, stageText: string) => void
): Promise<PreparedTrackingFile> {
  const mime = file.type as TrackingFileMimeType;
  if (!ALLOWED_FILE_MIMES.includes(mime)) {
    throw new Error('केवल PDF, JPG, PNG या WEBP फ़ाइल ही अपलोड की जा सकती है।');
  }

  const label = cleanStr(rawLabel, FIELD_LIMITS.trackingFileLabelMax) || 'प्रमाण पत्र / स्लिप';
  let fileName = cleanStr(file.name, FIELD_LIMITS.trackingFileNameMax) || 'document';
  let mimeType: TrackingFileMimeType = mime;
  let dataUrl = '';
  let sizeBytes = file.size;
  const originalSizeBytes = file.size;

  if (mime === 'application/pdf') {
    if (file.size > FIELD_LIMITS.trackingPdfMaxBytes) {
      throw new Error(
        `यह PDF फ़ाइल ${formatFileSize(file.size)} की है। अधिकतम सीमा 70 MB है — कृपया फ़ाइल थोड़ी छोटी करें।`
      );
    }
    if (file.size <= AUTO_COMPRESS_TARGET_BYTES) {
      dataUrl = await readFileAsDataUrl(file);
      sizeBytes = Math.max(1, estimateBase64Bytes(dataUrl));
      if (sizeBytes <= FIELD_LIMITS.trackingFileMaxBytes) {
        return { label, fileName, mimeType, sizeBytes, originalSizeBytes, wasCompressed: false, dataUrl };
      }
    }

    // Automatically compress large PDF down to ~500 KB directly in the browser
    // (Dynamically import toolsEngine so pdfjs-dist is never loaded on initial page boot)
    try {
      const { autoCompressPdfToTarget } = await import('../lib/toolsEngine');
      const compressed = await autoCompressPdfToTarget(
        file,
        AUTO_COMPRESS_TARGET_BYTES,
        onProgress
      );
      if (compressed.sizeBytes <= FIELD_LIMITS.trackingFileMaxBytes) {
        return {
          label,
          fileName,
          mimeType: 'application/pdf',
          sizeBytes: compressed.sizeBytes,
          originalSizeBytes,
          wasCompressed: compressed.wasCompressed,
          dataUrl: compressed.dataUrl,
        };
      }
      // Rare ultra-dense multi-page PDF still > 700 KB: fall back to Firebase Storage if enabled
      const blob = new Blob([new Uint8Array(compressed.bytes)], { type: 'application/pdf' });
      const fallbackFile = new File([blob], fileName, { type: 'application/pdf' });
      return {
        label,
        fileName,
        mimeType: 'application/pdf',
        sizeBytes: compressed.sizeBytes,
        originalSizeBytes,
        wasCompressed: compressed.wasCompressed,
        rawFile: fallbackFile,
        useStorage: true,
      };
    } catch (compressErr) {
      console.warn('Auto PDF compression failed, trying storage fallback:', compressErr);
      return {
        label,
        fileName,
        mimeType: 'application/pdf',
        sizeBytes: file.size,
        originalSizeBytes,
        wasCompressed: false,
        rawFile: file,
        useStorage: true,
      };
    }
  }

  // Images: automatically compress any image > 500 KB down to <= 500 KB
  if (file.size <= AUTO_COMPRESS_TARGET_BYTES) {
    dataUrl = await readFileAsDataUrl(file);
    sizeBytes = Math.max(1, estimateBase64Bytes(dataUrl));
    if (sizeBytes <= FIELD_LIMITS.trackingFileMaxBytes) {
      return { label, fileName, mimeType, sizeBytes, originalSizeBytes, wasCompressed: false, dataUrl };
    }
  }

  onProgress?.(40, 'फ़ोटो को 500 KB में ऑटो-कंप्रेस किया जा रहा है...');
  const compressed = await compressImageFile(file);
  dataUrl = compressed.dataUrl;
  mimeType = compressed.mimeType;
  sizeBytes = compressed.sizeBytes;
  if (!/\.jpe?g$/i.test(fileName)) {
    fileName = `${fileName.replace(/\.[^.]+$/, '')}.jpg`.slice(0, FIELD_LIMITS.trackingFileNameMax);
  }
  onProgress?.(100, 'कंप्रेस पूर्ण!');
  return { label, fileName, mimeType, sizeBytes, originalSizeBytes, wasCompressed: true, dataUrl };
}

export async function fetchTrackingFiles(trackingCode: string): Promise<TrackingFileItem[]> {
  const code = normalizeReferenceNumber(trackingCode);
  if (!FIELD_LIMITS.trackingCodeRegex.test(code)) return [];
  try {
    const manifestSnap = await getDoc(doc(db, 'trackingFiles', code));
    if (!manifestSnap.exists()) return [];
    const data = manifestSnap.data() as { fileIds?: unknown };
    const fileIds = Array.isArray(data.fileIds)
      ? data.fileIds.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, FIELD_LIMITS.trackingFileMaxCount)
      : [];
    if (fileIds.length === 0) return [];

    const snaps = await Promise.all(
      fileIds.map((fileId) => getDoc(doc(db, 'trackingFiles', code, 'files', fileId)))
    );
    return snaps
      .filter((s) => s.exists())
      .map((s) => ({ id: s.id, ...(s.data() as Omit<TrackingFileItem, 'id'>) }));
  } catch (error) {
    console.warn('Unable to load tracking files:', error);
    return [];
  }
}

function sanitizeStorageFileName(name: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9._\-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+/, '');
  return (cleaned || 'document.pdf').slice(0, 90);
}

export async function uploadTrackingFileAdmin(
  trackingCode: string,
  prepared: PreparedTrackingFile,
  onProgress?: (percent: number) => void
): Promise<TrackingFileItem> {
  const code = normalizeReferenceNumber(trackingCode);
  if (!FIELD_LIMITS.trackingCodeRegex.test(code)) {
    throw new Error('अमान्य आवेदन संख्या / पावती रसीद संख्या।');
  }
  const manifestRef = doc(db, 'trackingFiles', code);
  const manifestSnap = await getDoc(manifestRef);
  const existingIds: string[] =
    manifestSnap.exists() && Array.isArray((manifestSnap.data() as { fileIds?: unknown }).fileIds)
      ? ((manifestSnap.data() as { fileIds: string[] }).fileIds).filter((x) => typeof x === 'string')
      : [];

  if (existingIds.length >= FIELD_LIMITS.trackingFileMaxCount) {
    throw new Error(`एक आवेदन संख्या पर अधिकतम ${FIELD_LIMITS.trackingFileMaxCount} फ़ाइलें ही अपलोड की जा सकती हैं।`);
  }

  const fileRef = doc(collection(db, 'trackingFiles', code, 'files'));
  const nextIds = [...existingIds, fileRef.id];
  const cleanLabel = cleanStr(prepared.label, FIELD_LIMITS.trackingFileLabelMax) || 'प्रमाण पत्र / स्लिप';
  const cleanName = cleanStr(prepared.fileName, FIELD_LIMITS.trackingFileNameMax) || 'document';

  let uploadedStoragePath = '';
  let uploadedDownloadUrl = '';

  if (prepared.useStorage && prepared.rawFile) {
    const safeObjName = `${fileRef.id}-${sanitizeStorageFileName(cleanName)}`;
    uploadedStoragePath = `trackingFiles/${code}/${safeObjName}`.slice(0, 260);
    const objRef = storageRef(storage, uploadedStoragePath);

    try {
      uploadedDownloadUrl = await new Promise<string>((resolve, reject) => {
        const task = uploadBytesResumable(objRef, prepared.rawFile as File, {
          contentType: prepared.mimeType,
        });
        task.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0 && onProgress) {
              onProgress(Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
            }
          },
          (err) => reject(err),
          async () => {
            try {
              const url = await getDownloadURL(task.snapshot.ref);
              resolve(url);
            } catch (urlErr) {
              reject(urlErr);
            }
          }
        );
      });
    } catch (storageErr) {
      const codeStr =
        typeof storageErr === 'object' && storageErr !== null && 'code' in storageErr
          ? String((storageErr as { code?: unknown }).code || '')
          : '';
      console.error('Firebase Storage Upload Error:', storageErr);
      if (
        codeStr.includes('unauthorized') ||
        codeStr.includes('bucket') ||
        codeStr.includes('unknown') ||
        codeStr.includes('retry-limit')
      ) {
        throw new Error(
          'बड़ी PDF (700 KB – 70 MB) अपलोड करने के लिए Firebase Console में Storage चालू करें और Storage Rules में एडमिन अपलोड की अनुमति दें (या नीचे Google Drive लिंक पेस्ट करें)।'
        );
      }
      throw new Error('बड़ी PDF फ़ाइल अपलोड नहीं हो सकी। कृपया इंटरनेट जांचें या दोबारा प्रयास करें।');
    }

    const batch = writeBatch(db);
    batch.set(fileRef, {
      label: cleanLabel,
      fileName: cleanName,
      mimeType: prepared.mimeType,
      sizeBytes: prepared.sizeBytes,
      downloadUrl: uploadedDownloadUrl,
      storagePath: uploadedStoragePath,
      uploadedAt: serverTimestamp(),
    });
    batch.set(manifestRef, {
      fileIds: nextIds,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return {
        id: fileRef.id,
        label: cleanLabel,
        fileName: cleanName,
        mimeType: prepared.mimeType,
        sizeBytes: prepared.sizeBytes,
        downloadUrl: uploadedDownloadUrl,
        storagePath: uploadedStoragePath,
      };
    } catch (error) {
      // Cleanup orphaned storage object if metadata write fails
      try {
        await deleteObject(objRef);
      } catch {
        // Ignore cleanup failure
      }
      handleFirestoreError(error, OperationType.WRITE, `trackingFiles/${code}/files/${fileRef.id}`);
    }
  }

  const batch = writeBatch(db);
  batch.set(fileRef, {
    label: cleanLabel,
    fileName: cleanName,
    mimeType: prepared.mimeType,
    sizeBytes: prepared.sizeBytes,
    dataUrl: prepared.dataUrl || '',
    uploadedAt: serverTimestamp(),
  });
  batch.set(manifestRef, {
    fileIds: nextIds,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      id: fileRef.id,
      label: cleanLabel,
      fileName: cleanName,
      mimeType: prepared.mimeType,
      sizeBytes: prepared.sizeBytes,
      dataUrl: prepared.dataUrl || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `trackingFiles/${code}/files/${fileRef.id}`);
  }
}

export async function deleteTrackingFileAdmin(trackingCode: string, fileId: string): Promise<void> {
  const code = normalizeReferenceNumber(trackingCode);
  const manifestRef = doc(db, 'trackingFiles', code);
  const fileDocRef = doc(db, 'trackingFiles', code, 'files', fileId);

  try {
    const fileSnap = await getDoc(fileDocRef);
    if (fileSnap.exists()) {
      const sp = (fileSnap.data() as { storagePath?: unknown }).storagePath;
      if (typeof sp === 'string' && sp.startsWith('trackingFiles/')) {
        try {
          await deleteObject(storageRef(storage, sp));
        } catch {
          // Proceed even if storage file was already deleted
        }
      }
    }
  } catch {
    // Ignore read failure during cleanup
  }

  const manifestSnap = await getDoc(manifestRef);
  const existingIds: string[] =
    manifestSnap.exists() && Array.isArray((manifestSnap.data() as { fileIds?: unknown }).fileIds)
      ? ((manifestSnap.data() as { fileIds: string[] }).fileIds).filter((x) => typeof x === 'string' && x !== fileId)
      : [];

  const batch = writeBatch(db);
  batch.delete(fileDocRef);
  if (manifestSnap.exists()) {
    if (existingIds.length > 0) {
      batch.set(manifestRef, {
        fileIds: existingIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(manifestRef);
    }
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trackingFiles/${code}/files/${fileId}`);
  }
}

export async function deleteInquiryAdmin(inquiry: CustomerInquiry): Promise<void> {
  const code = inquiry.trackingCode;
  const cleanPhone = sanitizeIndianPhone(inquiry.phone || '');
  const manifestRef = doc(db, 'trackingFiles', code);
  const phoneIndex = await readExistingPhoneCodes(cleanPhone);
  const batch = writeBatch(db);
  try {
    const manifestSnap = await getDoc(manifestRef);
    if (manifestSnap.exists()) {
      const fileIds = Array.isArray((manifestSnap.data() as { fileIds?: unknown }).fileIds)
        ? ((manifestSnap.data() as { fileIds: string[] }).fileIds).filter((x) => typeof x === 'string')
        : [];
      for (const fid of fileIds) {
        const fRef = doc(db, 'trackingFiles', code, 'files', fid);
        try {
          const fSnap = await getDoc(fRef);
          if (fSnap.exists()) {
            const sp = (fSnap.data() as { storagePath?: unknown }).storagePath;
            if (typeof sp === 'string' && sp.startsWith('trackingFiles/')) {
              try {
                await deleteObject(storageRef(storage, sp));
              } catch {
                // Ignore missing storage object
              }
            }
          }
        } catch {
          // Ignore individual read error
        }
        batch.delete(fRef);
      }
      batch.delete(manifestRef);
    }
  } catch {
    // Ignore manifest lookup error during cleanup
  }
  if (phoneIndex.exists && phoneIndex.codes.includes(code)) {
    const nextCodes = phoneIndex.codes.filter((c) => c !== code);
    const phoneIndexRef = doc(db, 'trackingByPhone', cleanPhone);
    if (nextCodes.length > 0) {
      batch.set(phoneIndexRef, {
        trackingCodes: nextCodes,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(phoneIndexRef);
    }
  }
  batch.delete(doc(db, 'inquiries', inquiry.id));
  batch.delete(doc(db, 'tracking', code));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `inquiries/${inquiry.id}`);
  }
}

// -----------------------------------------------------------------------------
// Explicit One-Click Starter Content Seeding (Admin Action Only)
// -----------------------------------------------------------------------------
export async function seedStarterContent(currentSettings: SiteSettings): Promise<{
  servicesAdded: number;
  noticesAdded: number;
  faqsAdded: number;
}> {
  let servicesAdded = 0;
  let noticesAdded = 0;
  let faqsAdded = 0;

  try {
    const existingSettings = await getDoc(doc(db, 'settings', 'site'));
    if (!existingSettings.exists()) {
      await saveSiteSettings(currentSettings);
    }

    const existingServices = await getDocs(query(collection(db, 'services'), limit(1)));
    if (existingServices.empty) {
      const batch = writeBatch(db);
      for (const svc of STARTER_SERVICES) {
        const ref = doc(collection(db, 'services'));
        batch.set(ref, {
          ...normalizeServiceInput(svc),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        servicesAdded += 1;
      }
      await batch.commit();
    }

    const existingNotices = await getDocs(query(collection(db, 'notices'), limit(1)));
    if (existingNotices.empty) {
      const batch = writeBatch(db);
      for (const notice of STARTER_NOTICES) {
        const ref = doc(collection(db, 'notices'));
        batch.set(ref, {
          ...normalizeNoticeInput(notice),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        noticesAdded += 1;
      }
      await batch.commit();
    }

    const existingFaqs = await getDocs(query(collection(db, 'faqs'), limit(1)));
    if (existingFaqs.empty) {
      const batch = writeBatch(db);
      for (const faq of STARTER_FAQS) {
        const ref = doc(collection(db, 'faqs'));
        batch.set(ref, {
          ...normalizeFaqInput(faq),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        faqsAdded += 1;
      }
      await batch.commit();
    }

    return { servicesAdded, noticesAdded, faqsAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter_seed');
  }
}

export async function seedCsc48Services(): Promise<{ added: number; skipped: number }> {
  let added = 0;
  let skipped = 0;
  try {
    const existing = await fetchAllServicesAdmin();
    const existingTitles = new Set(existing.map((s) => s.title.trim().toLowerCase()));

    const toInsert = CSC_48_SERVICES.filter((svc) => {
      const key = svc.title.trim().toLowerCase();
      if (existingTitles.has(key)) {
        skipped += 1;
        return false;
      }
      existingTitles.add(key);
      return true;
    });

    const CHUNK_SIZE = 24;
    for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const svc of chunk) {
        const ref = doc(collection(db, 'services'));
        batch.set(ref, {
          ...normalizeServiceInput(svc),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added += 1;
      }
      await batch.commit();
    }

    return { added, skipped };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'csc_48_seed');
  }
}

export async function replaceAllServicesWithCsc48(): Promise<{ deleted: number; added: number }> {
  let deleted = 0;
  let added = 0;
  try {
    const snap = await getDocs(query(collection(db, 'services'), limit(500)));
    const existingDocs = snap.docs;

    const DELETE_CHUNK = 200;
    for (let i = 0; i < existingDocs.length; i += DELETE_CHUNK) {
      const chunk = existingDocs.slice(i, i + DELETE_CHUNK);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
        deleted += 1;
      }
      await batch.commit();
    }

    const INSERT_CHUNK = 24;
    for (let i = 0; i < CSC_48_SERVICES.length; i += INSERT_CHUNK) {
      const chunk = CSC_48_SERVICES.slice(i, i + INSERT_CHUNK);
      const batch = writeBatch(db);
      for (const svc of chunk) {
        const ref = doc(collection(db, 'services'));
        batch.set(ref, {
          ...normalizeServiceInput(svc),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added += 1;
      }
      await batch.commit();
    }

    return { deleted, added };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'csc_48_replace');
  }
}

// -----------------------------------------------------------------------------
// Live Data Backup Export & Safe Non-Destructive Restore (Admin Only)
// -----------------------------------------------------------------------------
export interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: SiteSettings;
  services: Array<ServiceInput>;
  notices: Array<NoticeInput>;
  faqs: Array<FaqInput>;
  inquiries: Array<{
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
    downloadUrl: string;
    downloadLabel: string;
  }>;
}

export async function restoreBackupContent(payload: Partial<BackupPayload>): Promise<{
  settingsRestored: boolean;
  servicesAdded: number;
  noticesAdded: number;
  faqsAdded: number;
}> {
  let settingsRestored = false;
  let servicesAdded = 0;
  let noticesAdded = 0;
  let faqsAdded = 0;

  try {
    if (payload.settings && typeof payload.settings === 'object' && payload.settings.shopName) {
      await saveSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...payload.settings });
      settingsRestored = true;
    }

    if (Array.isArray(payload.services) && payload.services.length > 0) {
      const existing = await fetchAllServicesAdmin();
      const existingTitles = new Set(existing.map((s) => s.title.trim().toLowerCase()));
      const batch = writeBatch(db);
      for (const svc of payload.services.slice(0, 100)) {
        if (!svc || typeof svc.title !== 'string') continue;
        const key = svc.title.trim().toLowerCase();
        if (!key || existingTitles.has(key)) continue;
        existingTitles.add(key);
        const ref = doc(collection(db, 'services'));
        batch.set(ref, {
          ...normalizeServiceInput({
            title: svc.title,
            subtitle: svc.subtitle || '',
            category: svc.category || 'सरकारी सेवाएं',
            pdfCategory: svc.pdfCategory || '',
            description: svc.description || '',
            fee: Number(svc.fee) || 0,
            feeNote: svc.feeNote || '',
            processingTime: svc.processingTime || '',
            documents: Array.isArray(svc.documents) ? svc.documents : [],
            docSpecs: Array.isArray(svc.docSpecs) ? svc.docSpecs : undefined,
            allowUpload: svc.allowUpload !== false,
            allowQty: Boolean(svc.allowQty),
            qtyLabel: svc.qtyLabel || '',
            defaultQty: Number(svc.defaultQty) || 1,
            isBijliBill: Boolean(svc.isBijliBill),
            isRationCardService: Boolean(svc.isRationCardService),
            conditions: Array.isArray(svc.conditions) ? svc.conditions : undefined,
            customFields: Array.isArray(svc.customFields) ? svc.customFields : undefined,
            featured: Boolean(svc.featured),
            active: svc.active !== false,
            sortOrder: Number(svc.sortOrder) || 1,
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        servicesAdded += 1;
      }
      if (servicesAdded > 0) await batch.commit();
    }

    if (Array.isArray(payload.notices) && payload.notices.length > 0) {
      const existing = await fetchAllNoticesAdmin();
      const existingTitles = new Set(existing.map((n) => n.title.trim().toLowerCase()));
      const batch = writeBatch(db);
      for (const n of payload.notices.slice(0, 100)) {
        if (!n || typeof n.title !== 'string') continue;
        const key = n.title.trim().toLowerCase();
        if (!key || existingTitles.has(key)) continue;
        existingTitles.add(key);
        const ref = doc(collection(db, 'notices'));
        batch.set(ref, {
          ...normalizeNoticeInput({
            title: n.title,
            body: n.body || '',
            dateLabel: n.dateLabel || '',
            priority:
              n.priority === 'urgent' || n.priority === 'important' ? n.priority : 'normal',
            linkUrl: n.linkUrl || '',
            active: n.active !== false,
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        noticesAdded += 1;
      }
      if (noticesAdded > 0) await batch.commit();
    }

    if (Array.isArray(payload.faqs) && payload.faqs.length > 0) {
      const existing = await fetchAllFaqsAdmin();
      const existingQuestions = new Set(existing.map((f) => f.question.trim().toLowerCase()));
      const batch = writeBatch(db);
      for (const f of payload.faqs.slice(0, 100)) {
        if (!f || typeof f.question !== 'string' || typeof f.answer !== 'string') continue;
        const key = f.question.trim().toLowerCase();
        if (!key || existingQuestions.has(key)) continue;
        existingQuestions.add(key);
        const ref = doc(collection(db, 'faqs'));
        batch.set(ref, {
          ...normalizeFaqInput({
            question: f.question,
            answer: f.answer,
            sortOrder: Number(f.sortOrder) || 1,
            active: f.active !== false,
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        faqsAdded += 1;
      }
      if (faqsAdded > 0) await batch.commit();
    }

    return { settingsRestored, servicesAdded, noticesAdded, faqsAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backup_restore');
  }
}

