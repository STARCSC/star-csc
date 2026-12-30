import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Lock,
  MapPin,
  MessageCircle,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  BHARATPE_MERCHANT_NAME,
  BHARATPE_UPI_ID,
  calculateBijliCharge,
  DEDICATED_POST_OFFICE_VILLAGES,
  DEFAULT_CSC_WHATSAPP,
  getEffectiveDocSpecs,
  HAPUR_POST_OFFICES,
} from '../data/cscServicesData';
import {
  generateCscReceiptPdf,
  ReceiptApplicationData,
  ReceiptUploadedDoc,
  triggerReceiptDownload,
} from '../lib/cscReceiptPdf';
import {
  formatWhatsAppNumber,
  sanitizeIndianPhone,
  submitCustomerInquiry,
} from '../services/firestoreService';
import {
  confirmRazorpayPayment,
  fetchRazorpayStatus,
  openRazorpayCheckout,
  requestRazorpayOrder,
} from '../lib/razorpay';
import {
  CATEGORY_LABELS_HI,
  SERVICE_CATEGORIES,
  ServiceDocSpec,
  ServiceItem,
  SiteSettings,
} from '../types';
import { RobotCaptcha } from './RobotCaptcha';

interface CscApplyFormProps {
  services: ServiceItem[];
  settings: SiteSettings;
  preselectedService: ServiceItem | null;
  onClearPreselected: () => void;
  onGoToTrack?: (code: string) => void;
}

interface PostOfficeOption {
  name: string;
  label: string;
}

export function CscApplyForm({
  services,
  settings,
  preselectedService,
  onClearPreselected,
  onGoToTrack,
}: CscApplyFormProps) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [isLocked, setIsLocked] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [pincode, setPincode] = useState('');
  const [pinStatus, setPinStatus] = useState('(6 अंकों का पिनकोड दर्ज करें)');
  const [pinStatusTone, setPinStatusTone] = useState<'muted' | 'ok' | 'err' | 'loading'>('muted');
  const [stateVal, setStateVal] = useState('');
  const [districtVal, setDistrictVal] = useState('');
  const [postOffices, setPostOffices] = useState<PostOfficeOption[]>([]);
  const [selectedPo, setSelectedPo] = useState('');
  const [villages, setVillages] = useState<string[]>([]);
  const [selectedVillage, setSelectedVillage] = useState('');
  const [street, setStreet] = useState('');

  const [conditionIdx, setConditionIdx] = useState(0);
  const [qty, setQty] = useState(1);

  const [bijliAmount, setBijliAmount] = useState('');
  const [bijliMode, setBijliMode] = useState<'acc' | 'doc'>('acc');
  const [bijliAccount, setBijliAccount] = useState('');

  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, ReceiptUploadedDoc>>({});
  const [details, setDetails] = useState('');

  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [formError, setFormError] = useState('');

  // Payment modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payStage, setPayStage] = useState<'active' | 'failed' | 'success'>('active');
  const [payMethod, setPayMethod] = useState<'razorpay' | 'upi_manual'>('razorpay');
  const [razorpayReady, setRazorpayReady] = useState<boolean | null>(null);
  const [payError, setPayError] = useState('');
  const [utr, setUtr] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [pendingApp, setPendingApp] = useState<ReceiptApplicationData | null>(null);
  const [lastPdfBlob, setLastPdfBlob] = useState<Blob | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [shareNote, setShareNote] = useState('');

  const waDigits = formatWhatsAppNumber(settings.whatsapp || settings.phone || DEFAULT_CSC_WHATSAPP);

  const availableCategories = useMemo(() => {
    const builtIn = new Set<string>(SERVICE_CATEGORIES);
    const ordered: string[] = [];
    for (const c of SERVICE_CATEGORIES) {
      if (services.some((s) => s.category === c)) ordered.push(c);
    }
    for (const s of services) {
      if (s.category && !builtIn.has(s.category) && !ordered.includes(s.category)) {
        ordered.push(s.category);
      }
    }
    return ordered;
  }, [services]);

  const categoryServices = useMemo(
    () => services.filter((s) => s.category === selectedCategory),
    [services, selectedCategory]
  );

  const activeService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  // Sync when a user clicks "ऑनलाइन आवेदन करें" on a service card/modal
  useEffect(() => {
    if (!preselectedService) return;
    setSelectedCategory(preselectedService.category);
    setSelectedServiceId(preselectedService.id);
    setIsLocked(true);
    setConditionIdx(0);
    setQty(preselectedService.defaultQty && preselectedService.defaultQty >= 1 ? preselectedService.defaultQty : 1);
    setUploadedFiles({});
    setCustomValues({});
    setFormError('');
  }, [preselectedService]);

  const handleSelectService = (svcId: string) => {
    setSelectedServiceId(svcId);
    const found = services.find((s) => s.id === svcId);
    setConditionIdx(0);
    setQty(found?.defaultQty && found.defaultQty >= 1 ? found.defaultQty : 1);
    setUploadedFiles({});
    setCustomValues({});
    setFormError('');
  };

  // Pincode lookup with Hapur 245101 fast cache + India Post API + offline fallback
  const handlePincodeChange = async (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    if (clean.length < 6) {
      setPinStatus('(6 अंकों का पिनकोड दर्ज करें)');
      setPinStatusTone('muted');
      setStateVal('');
      setDistrictVal('');
      setPostOffices([]);
      setSelectedPo('');
      setVillages([]);
      setSelectedVillage('');
      return;
    }

    if (clean === '245101') {
      setStateVal('Uttar Pradesh');
      setDistrictVal('Hapur (हापुड़)');
      setPostOffices(HAPUR_POST_OFFICES.map((p) => ({ name: p.name, label: `${p.name} [${p.type}]` })));
      setSelectedPo('');
      setVillages([]);
      setSelectedVillage('');
      setPinStatus('✓ हापुड़ (245101) के सभी BO/SO/HO डाकघर लोड हुए!');
      setPinStatusTone('ok');
      return;
    }

    setPinStatus('डाक विभाग से डेटा लोड हो रहा है...');
    setPinStatusTone('loading');
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${clean}`);
      const data = (await res.json()) as Array<{
        Status: string;
        PostOffice?: Array<{ Name: string; BranchType: string; State: string; District: string; Pincode: string }>;
      }>;
      if (data && data[0] && data[0].Status === 'Success' && data[0].PostOffice?.length) {
        const list = data[0].PostOffice;
        const first = list[0];
        setStateVal(first.State);
        const dist =
          first.Pincode.startsWith('245') && first.District.toLowerCase().includes('ghaziabad')
            ? 'Hapur (हापुड़)'
            : first.District;
        setDistrictVal(dist);
        const seen = new Set<string>();
        const opts: PostOfficeOption[] = [];
        for (const po of list) {
          if (!seen.has(po.Name)) {
            seen.add(po.Name);
            opts.push({ name: po.Name, label: `${po.Name} [${po.BranchType}]` });
          }
        }
        setPostOffices(opts);
        setSelectedPo('');
        setVillages([]);
        setSelectedVillage('');
        setPinStatus(`✓ ${dist}, ${first.State} के डाकघर लोड हुए!`);
        setPinStatusTone('ok');
      } else {
        setPostOffices([{ name: 'Other PO', label: 'अन्य पोस्ट ऑफिस' }]);
        setSelectedPo('Other PO');
        setVillages(['अन्य गाँव / कस्बा (नीचे बॉक्स में लिखें)']);
        setSelectedVillage('अन्य गाँव / कस्बा (नीचे बॉक्स में लिखें)');
        setPinStatus('पिनकोड नहीं मिला। कृपया राज्य, जिला व गाँव स्वयं लिखें।');
        setPinStatusTone('err');
      }
    } catch {
      setPostOffices([{ name: 'Other PO', label: 'अन्य पोस्ट ऑफिस' }]);
      setSelectedPo('Other PO');
      setVillages(['अन्य गाँव / कस्बा (नीचे बॉक्स में लिखें)']);
      setSelectedVillage('अन्य गाँव / कस्बा (नीचे बॉक्स में लिखें)');
      setPinStatus('ऑफलाइन मोड। कृपया नीचे पोस्ट ऑफिस व गाँव चुनें या लिखें।');
      setPinStatusTone('muted');
    }
  };

  const handlePoChange = (poName: string) => {
    setSelectedPo(poName);
    setSelectedVillage('');
    if (!poName) {
      setVillages([]);
      return;
    }
    const dedicated = DEDICATED_POST_OFFICE_VILLAGES[poName];
    if (dedicated) {
      setVillages([...dedicated, `+ अन्य गाँव / मोहल्ला (${poName} के अंतर्गत)`]);
      return;
    }
    setVillages([
      `${poName} (मूल कस्बा / गाँव)`,
      `${poName} वार्ड / मोहल्ला क्षेत्र`,
      `+ अन्य गाँव / मोहल्ला (नीचे बॉक्स में लिखें)`,
    ]);
  };

  // Active condition & effective docs list
  const hasConditions = Boolean(activeService?.conditions && activeService.conditions.length > 0);
  const chosenCondition =
    hasConditions && activeService?.conditions
      ? activeService.conditions[Math.min(conditionIdx, activeService.conditions.length - 1)]
      : null;

  const activeDocSpecs: ServiceDocSpec[] = useMemo(() => {
    if (!activeService) return [];
    const masterUpload = activeService.allowUpload !== false;
    if (activeService.isBijliBill) return [];

    if (chosenCondition) {
      return (chosenCondition.docs || []).map((d) => ({
        name: d.name,
        mandatory: Boolean(d.mandatory),
        allowUpload: masterUpload && d.allowUpload !== false,
      }));
    }

    const base = getEffectiveDocSpecs(activeService);
    if (activeService.isRationCardService) {
      const safeQty = Math.max(1, Math.min(20, qty || 1));
      const extras: ServiceDocSpec[] = [];
      for (let i = 1; i <= safeQty; i += 1) {
        const label =
          i === 1 && activeService.title.includes('नया राशन कार्ड')
            ? 'मुखिया (सदस्य 1) का आधार कार्ड'
            : `सदस्य ${i} का आधार कार्ड`;
        extras.push({ name: label, mandatory: true, allowUpload: masterUpload });
      }
      return [...base, ...extras];
    }
    return base;
  }, [activeService, chosenCondition, qty]);

  const uploadableDocs = activeDocSpecs.filter((d) => d.allowUpload);

  // Live calculated total fee
  const feeBreakdown = useMemo(() => {
    if (!activeService) return { amount: 0, label: '₹0' };
    if (activeService.isBijliBill) {
      const bAmt = Math.max(0, Number(bijliAmount) || 0);
      const charge = calculateBijliCharge(bAmt);
      const total = bAmt + charge;
      return {
        amount: total,
        label: `₹${total} (बिल: ₹${bAmt} + सेवा शुल्क: ₹${charge})`,
      };
    }
    if (chosenCondition) {
      return {
        amount: chosenCondition.fee,
        label: chosenCondition.feeText || `₹${chosenCondition.fee}`,
      };
    }
    const safeQty = activeService.allowQty ? Math.max(1, qty || 1) : 1;
    const total = activeService.fee * safeQty;
    return {
      amount: total,
      label: safeQty > 1 ? `₹${total} (${safeQty} × ₹${activeService.fee})` : `₹${total}`,
    };
  }, [activeService, bijliAmount, chosenCondition, qty]);

  const handleFilePick = (key: string, docName: string, file: File | null) => {
    if (!file) {
      setUploadedFiles((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    setUploadedFiles((prev) => ({
      ...prev,
      [key]: { name: docName, file },
    }));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanPhone = sanitizeIndianPhone(mobile);
    if (customerName.trim().length < 2) {
      setFormError('कृपया अपना पूरा नाम दर्ज करें।');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      setFormError('कृपया 10 अंकों का मान्य मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (pincode.length !== 6 || !stateVal.trim() || !districtVal.trim() || !selectedPo || !selectedVillage) {
      setFormError('कृपया पिनकोड, राज्य, जिला, डाकघर और गाँव का पूरा पता भरें।');
      return;
    }
    if (!activeService) {
      setFormError('कृपया सेवा श्रेणी और विशिष्ट सेवा चुनें।');
      return;
    }

    let bijliInfo = '';
    if (activeService.isBijliBill) {
      const bAmt = Number(bijliAmount);
      if (!bAmt || bAmt <= 0) {
        setFormError('कृपया बिजली बिल की वैध राशि दर्ज करें।');
        return;
      }
      const bCharge = calculateBijliCharge(bAmt);
      if (bijliMode === 'acc') {
        if (bijliAccount.length !== 10) {
          setFormError('कृपया 10 अंकों की वैध बिजली खाता संख्या दर्ज करें।');
          return;
        }
        bijliInfo = `Account ID: ${bijliAccount} | Bill: Rs. ${bAmt} | Charge: Rs. ${bCharge}`;
      } else {
        if (!uploadedFiles['bijli_doc']) {
          setFormError('कृपया पुराने बिजली बिल की फोटो अपलोड करें।');
          return;
        }
        bijliInfo = `Bill Slip Uploaded | Bill: Rs. ${bAmt} | Charge: Rs. ${bCharge}`;
      }
    }

    // Validate required custom fields
    if (activeService.customFields && activeService.customFields.length > 0) {
      for (const cf of activeService.customFields) {
        if (cf.required && !(customValues[cf.id] || '').trim()) {
          setFormError(`कृपया "${cf.label}" भरें।`);
          return;
        }
      }
    }

    // Validate mandatory uploaded docs
    for (let idx = 0; idx < activeDocSpecs.length; idx += 1) {
      const spec = activeDocSpecs[idx];
      if (spec.allowUpload && spec.mandatory && !uploadedFiles[`doc_${idx}`]) {
        setFormError(`कृपया अनिवार्य दस्तावेज़ अपलोड करें: ${spec.name}`);
        return;
      }
    }

    if (!captchaVerified) {
      setFormError('कृपया आगे बढ़ने से पहले "मैं रोबोट नहीं हूँ" सुरक्षा सत्यापन पूरा करें।');
      return;
    }

    const cleanVil = selectedVillage.replace(/\s*\([\u0900-\u097F\s]+\)/g, '').trim();
    const cleanPo = selectedPo.replace(/\s*\([\u0900-\u097F\s]+\)/g, '').replace(/\[.*\]/g, '').trim();
    const cleanDist = districtVal.replace(/\s*\([\u0900-\u097F\s]+\)/g, '').trim();
    const formattedAddress = `${cleanVil}, Post: ${cleanPo}, Dist: ${cleanDist}, State: ${stateVal.trim()}, PIN: ${pincode}${street.trim() ? ` (${street.trim()})` : ''}`;

    const customSummary = (activeService.customFields || [])
      .map((cf) => {
        const val = (customValues[cf.id] || '').trim();
        return val ? `${cf.label}: ${val}` : '';
      })
      .filter(Boolean)
      .join(' | ');

    const now = new Date();
    const appRefId = `STAR-${Math.floor(100000 + Math.random() * 900000)}`;

    setPendingApp({
      appId: appRefId,
      name: customerName.trim(),
      phone: cleanPhone,
      address: formattedAddress,
      category: activeService.category,
      pdfCategory: activeService.pdfCategory || activeService.category,
      task: activeService.title,
      pdfTask: activeService.subtitle || activeService.title,
      qty: activeService.allowQty ? Math.max(1, qty || 1) : 1,
      conditionText: chosenCondition?.label || '',
      pdfCondition: chosenCondition?.pdfCondition || '',
      amount: feeBreakdown.amount,
      utr: '',
      bijliInfo,
      customFieldSummary: customSummary,
      details: details.trim(),
      date: now.toLocaleDateString('en-GB'),
      time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    });

    setUtr('');
    setPayError('');
    setShareNote('');
    setPayStage('active');
    setPayMethod('razorpay');
    setRazorpayReady(null);
    setPayModalOpen(true);
    void fetchRazorpayStatus().then((ready) => {
      setRazorpayReady(ready);
      setPayMethod(ready ? 'razorpay' : 'upi_manual');
    });
  };

  const finalizeApplicationAndReceipt = async (params: {
    baseApp: ReceiptApplicationData;
    paymentRef: string;
    paymentProvider: 'razorpay' | 'upi_manual';
    orderId?: string;
    methodLabel: string;
    verifiedAmount: number;
  }) => {
    const { baseApp, paymentRef, paymentProvider, orderId, methodLabel, verifiedAmount } = params;
    const messageSummary = [
      `पता: ${baseApp.address}`,
      baseApp.qty > 1 ? `संख्या: ${baseApp.qty}` : '',
      baseApp.conditionText ? `विकल्प: ${baseApp.conditionText}` : '',
      baseApp.bijliInfo || '',
      baseApp.customFieldSummary || '',
      paymentProvider === 'razorpay'
        ? `Razorpay Verified (${methodLabel}) | PayID: ${paymentRef}${orderId ? ` | Order: ${orderId}` : ''} | राशि: ₹${verifiedAmount}`
        : `UPI UTR (मैनुअल): ${paymentRef} | राशि: ₹${verifiedAmount}`,
      baseApp.details ? `नोट: ${baseApp.details}` : '',
    ]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 495);

    let trackingCode = baseApp.appId;
    try {
      const res = await submitCustomerInquiry({
        customerName: baseApp.name,
        phone: baseApp.phone,
        serviceId: activeService?.id || '',
        serviceName: baseApp.task,
        preferredSlot:
          paymentProvider === 'razorpay'
            ? 'ऑनलाइन आवेदन (Razorpay सत्यापित)'
            : 'ऑनलाइन आवेदन (UPI मैनुअल UTR)',
        message: messageSummary,
      });
      trackingCode = res.trackingCode;
    } catch (saveErr) {
      console.warn('Firestore inquiry save note:', saveErr);
    }

    const finalApp: ReceiptApplicationData = {
      ...baseApp,
      amount: verifiedAmount,
      trackingCode,
      utr: paymentRef,
      paymentProvider,
      orderId,
    };
    setPendingApp(finalApp);

    const docsArray = Object.values(uploadedFiles);
    const blob = await generateCscReceiptPdf(finalApp, docsArray, {
      phone: settings.phone || '9557054388',
      email: settings.email || 'STARCSCSALEPUR@GMAIL.COM',
      proprietor: settings.proprietorName || 'Mohd Sufyan',
      address: `${settings.address}, ${settings.cityDistrict}`,
    });
    setLastPdfBlob(blob);
    triggerReceiptDownload(blob, finalApp.trackingCode || finalApp.appId);
    setPayStage('success');
    setCaptchaVerified(false);
    setCaptchaReset((n) => n + 1);
  };

  const handleRazorpayPay = async () => {
    if (!pendingApp) return;
    if (pendingApp.amount < 1) {
      setPayError('इस सेवा की राशि ₹0 है, इसलिए ऑनलाइन भुगतान आवश्यक नहीं है।');
      return;
    }
    setPayError('');
    setVerifying(true);
    const currentApp = pendingApp;
    try {
      const order = await requestRazorpayOrder({
        amount: currentApp.amount,
        receipt: currentApp.appId,
        serviceName: currentApp.task,
        customerName: currentApp.name,
        phone: currentApp.phone,
      });

      await openRazorpayCheckout({
        order,
        shopName: settings.shopName,
        description: `${currentApp.task}${currentApp.qty > 1 ? ` (Qty: ${currentApp.qty})` : ''}`,
        customerName: currentApp.name,
        phone: currentApp.phone,
        onSuccess: (payload) => {
          void (async () => {
            setVerifying(true);
            try {
              const verified = await confirmRazorpayPayment({
                razorpay_order_id: payload.razorpay_order_id,
                razorpay_payment_id: payload.razorpay_payment_id,
                razorpay_signature: payload.razorpay_signature,
                expectedAmountRupees: currentApp.amount,
              });
              if (!verified.verified) {
                throw new Error('भुगतान सर्वर पर सत्यापित नहीं हो सका।');
              }
              await finalizeApplicationAndReceipt({
                baseApp: currentApp,
                paymentRef: verified.paymentId,
                paymentProvider: 'razorpay',
                orderId: verified.orderId,
                methodLabel: verified.method,
                verifiedAmount: verified.amountRupees,
              });
            } catch (verifyErr) {
              setPayError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'भुगतान सत्यापन विफल रहा। यदि राशि कटी है तो संचालक से संपर्क करें।'
              );
              setPayStage('failed');
            } finally {
              setVerifying(false);
            }
          })();
        },
        onFailure: (msg) => {
          setPayError(msg);
          setPayStage('failed');
          setVerifying(false);
        },
        onDismiss: () => {
          setVerifying(false);
        },
      });
    } catch (err) {
      setPayError(
        err instanceof Error
          ? err.message
          : 'Razorpay भुगतान शुरू नहीं हो सका। कृपया दोबारा प्रयास करें।'
      );
      setPayStage('failed');
      setVerifying(false);
    }
  };

  const handleVerifyManualUtr = async () => {
    if (!pendingApp) return;
    const cleanUtr = utr.replace(/\D/g, '').slice(0, 12);
    if (cleanUtr.length !== 12) {
      setPayError('UPI का UTR नंबर ठीक 12 अंकों का होना अनिवार्य है। कृपया सही नंबर दर्ज करें।');
      setPayStage('failed');
      return;
    }

    setPayError('');
    setVerifying(true);
    try {
      await finalizeApplicationAndReceipt({
        baseApp: pendingApp,
        paymentRef: cleanUtr,
        paymentProvider: 'upi_manual',
        methodLabel: 'upi',
        verifiedAmount: pendingApp.amount,
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!pendingApp) return;
    const ref = pendingApp.trackingCode || pendingApp.appId;
    const isRazorpay = pendingApp.paymentProvider === 'razorpay';
    const lines = [
      `*नया ऑनलाइन सेवा आवेदन व भुगतान रसीद*`,
      `*${settings.shopName}*`,
      `------------------------------------`,
      `आवेदन संख्या: ${ref}`,
      `ग्राहक का नाम: ${pendingApp.name}`,
      `मोबाइल नंबर: ${pendingApp.phone}`,
      `पता: ${pendingApp.address}`,
      `सेवा श्रेणी: ${pendingApp.category}`,
      `विशिष्ट सेवा: ${pendingApp.task}${pendingApp.qty > 1 ? ` [Qty: ${pendingApp.qty}]` : ''}${pendingApp.conditionText ? ` (${pendingApp.conditionText})` : ''}`,
      pendingApp.bijliInfo ? `बिजली विवरण: ${pendingApp.bijliInfo}` : '',
      pendingApp.customFieldSummary ? `अतिरिक्त विवरण: ${pendingApp.customFieldSummary}` : '',
      `जमा शुल्क: ₹${pendingApp.amount} (${isRazorpay ? 'Razorpay स्वतः सत्यापित' : 'BharatPe UPI - मैनुअल UTR'})`,
      isRazorpay ? `Payment ID: ${pendingApp.utr}` : `12-अंकों का UTR No: ${pendingApp.utr}`,
      isRazorpay && pendingApp.orderId ? `Order ID: ${pendingApp.orderId}` : '',
      pendingApp.details ? `नोट: ${pendingApp.details}` : '',
      `------------------------------------`,
      `कृपया डाउनलोड हुई पावती रसीद (PDF) भी WhatsApp पर अटैच करके भेजें।`,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.canShare && lastPdfBlob) {
      const pdfFile = new File([lastPdfBlob], `Star_CSC_Receipt_${ref}.pdf`, {
        type: 'application/pdf',
      });
      if (navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Star CSC Receipt - ${ref}`,
            text: lines,
          });
          return;
        } catch {
          // User closed share sheet — fall through to WhatsApp link
        }
      }
    }

    setShareNote('PDF रसीद डाउनलोड हो चुकी है। कृपया WhatsApp चैट में अटैच (📎) करके भेजें।');
    const a = document.createElement('a');
    a.href = `https://wa.me/${waDigits}?text=${encodeURIComponent(lines)}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyRef = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const upiUrl = pendingApp
    ? `upi://pay?pa=${BHARATPE_UPI_ID}&pn=${encodeURIComponent(BHARATPE_MERCHANT_NAME)}&am=${pendingApp.amount}&cu=INR&tn=${encodeURIComponent(pendingApp.task.slice(0, 25))}`
    : '';
  const qrApiUrl = upiUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiUrl)}`
    : '';

  return (
    <div id="csc-apply-form" className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-md p-6 sm:p-8 lg:p-10">
      <div className="mb-7">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-0.5 w-10 bg-orange-500" />
          <span className="text-xs font-bold text-orange-600 tracking-wider">
            डिजिटल आवेदन व पावती रसीद
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#0a2240] tracking-wide">
          ऑनलाइन सेवा आवेदन एवं भुगतान फॉर्म
        </h2>
        <p className="text-sm text-slate-600 mt-1.5">
          पिनकोड दर्ज करते ही डाकघर (BO/SO/HO) और संबंधित गाँव लोड होंगे। सेवा अनुसार दस्तावेज़ अपलोड, लाइव शुल्क गणना और अधिकृत PDF पावती रसीद प्राप्त करें।
        </p>
      </div>

      <form onSubmit={handleSubmitForm} className="space-y-6">
        {/* Name & Mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="csc-name" className="block text-xs font-bold text-slate-700 mb-1.5">
              आपका पूरा नाम *
            </label>
            <input
              id="csc-name"
              type="text"
              required
              maxLength={80}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="उदा. मोहम्मद आसिफ"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition"
            />
          </div>
          <div>
            <label htmlFor="csc-mobile" className="block text-xs font-bold text-slate-700 mb-1.5">
              मोबाइल नंबर (10 अंक) *
            </label>
            <input
              id="csc-mobile"
              type="tel"
              required
              maxLength={10}
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="उदा. 9557054388"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition"
            />
          </div>
        </div>

        {/* Pincode -> Post Office -> Village Hierarchy */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0a2240]">
            <MapPin className="w-4 h-4 text-orange-600" />
            आपका पूरा पता (पिनकोड → डाकघर → गाँव) *
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="csc-pin" className="block text-xs font-bold text-slate-700 mb-1">
                1. एरिया पिनकोड (6 अंक) *
              </label>
              <input
                id="csc-pin"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => void handlePincodeChange(e.target.value)}
                placeholder="उदा. 245101"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <p
                className={`text-[11px] font-semibold mt-1 ${
                  pinStatusTone === 'ok'
                    ? 'text-emerald-700'
                    : pinStatusTone === 'err'
                      ? 'text-rose-600'
                      : pinStatusTone === 'loading'
                        ? 'text-[#0a2240]'
                        : 'text-slate-500'
                }`}
              >
                {pinStatus}
              </p>
            </div>

            <div>
              <label htmlFor="csc-state" className="block text-xs font-bold text-slate-700 mb-1">
                2. राज्य (State) *
              </label>
              <input
                id="csc-state"
                type="text"
                required
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                placeholder="स्वतः लोड होगा"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label htmlFor="csc-dist" className="block text-xs font-bold text-slate-700 mb-1">
                3. ज़िला (District) *
              </label>
              <input
                id="csc-dist"
                type="text"
                required
                value={districtVal}
                onChange={(e) => setDistrictVal(e.target.value)}
                placeholder="स्वतः लोड होगा"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label htmlFor="csc-po" className="block text-xs font-bold text-slate-700 mb-1">
                4. डाकघर / पोस्ट ऑफिस (BO/SO/HO) *
              </label>
              <select
                id="csc-po"
                required
                value={selectedPo}
                onChange={(e) => handlePoChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="">-- पहले पिनकोड दर्ज करें --</option>
                {postOffices.map((po) => (
                  <option key={po.name} value={po.name}>
                    {po.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="csc-village" className="block text-xs font-bold text-slate-700 mb-1">
                5. गाँव / कस्बा (Village / Town) *
              </label>
              <select
                id="csc-village"
                required
                value={selectedVillage}
                onChange={(e) => setSelectedVillage(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="">-- पहले पोस्ट ऑफिस चुनें --</option>
                {villages.map((vil) => (
                  <option key={vil} value={vil}>
                    {vil}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="csc-street" className="block text-xs font-bold text-slate-700 mb-1">
              मकान नं. / गली / मोहल्ला / अन्य विवरण (वैकल्पिक)
            </label>
            <input
              id="csc-street"
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="उदा. सालेपुर कोटला, निकट बड़ी मस्जिद या वार्ड नं. 4"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        {/* Service Selection (Locked or Dropdowns) */}
        {isLocked && activeService ? (
          <div>
            <p className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-orange-600" />
              चयनित सेवा (Locked)
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-orange-50/70 border border-orange-300 rounded-xl px-4 py-3">
              <div>
                <p className="text-sm font-bold text-[#0a2240]">{activeService.title}</p>
                <p className="text-xs text-slate-600">
                  {CATEGORY_LABELS_HI[activeService.category] || activeService.category}
                  {activeService.subtitle ? ` · ${activeService.subtitle}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsLocked(false);
                  onClearPreselected();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0a2240] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5 text-orange-600" />
                सेवा बदलें
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="csc-cat" className="block text-xs font-bold text-slate-700 mb-1.5">
                सेवा की श्रेणी *
              </label>
              <select
                id="csc-cat"
                required
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setSelectedServiceId('');
                  setUploadedFiles({});
                  setCustomValues({});
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
              >
                <option value="">-- सेवा श्रेणी चुनें --</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS_HI[c] || c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="csc-task" className="block text-xs font-bold text-slate-700 mb-1.5">
                विशिष्ट सेवा चुनें *
              </label>
              <select
                id="csc-task"
                required
                value={selectedServiceId}
                onChange={(e) => handleSelectService(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
              >
                <option value="">-- पहले श्रेणी चुनें --</option>
                {categoryServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Quantity Input (when enabled by admin/service) */}
        {activeService?.allowQty && !hasConditions && !activeService.isBijliBill && (
          <div className="max-w-sm">
            <label htmlFor="csc-qty" className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-orange-600" />
              {activeService.qtyLabel || 'प्रतियों / यूनिट की संख्या'} *
            </label>
            <input
              id="csc-qty"
              type="number"
              min={1}
              max={1000}
              required
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
            />
          </div>
        )}

        {/* Conditional Pricing / Options */}
        {activeService && hasConditions && activeService.conditions && (
          <div>
            <label htmlFor="csc-cond" className="block text-xs font-bold text-slate-700 mb-1.5">
              सेवा विकल्प / शर्त चुनें *
            </label>
            <select
              id="csc-cond"
              value={conditionIdx}
              onChange={(e) => {
                setConditionIdx(Number(e.target.value));
                setUploadedFiles({});
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-orange-50/40 border border-orange-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {activeService.conditions.map((cond, idx) => (
                <option key={`${cond.label}-${idx}`} value={idx}>
                  {cond.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Electricity Bill Flow */}
        {activeService?.isBijliBill && (
          <div className="bg-slate-50 border border-orange-300 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0a2240] flex items-center gap-2">
              <Zap className="w-4 h-4 text-orange-600" />
              बिजली बिल भुगतान विवरण
            </h3>

            <div>
              <label htmlFor="bijli-amt" className="block text-xs font-bold text-slate-700 mb-1">
                बिजली बिल की कुल राशि (₹) *
              </label>
              <input
                id="bijli-amt"
                type="number"
                min={1}
                required
                value={bijliAmount}
                onChange={(e) => setBijliAmount(e.target.value)}
                placeholder="उदा. 850 या 1450"
                className="w-full max-w-xs px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                सेवा शुल्क स्लैब: ₹100–₹1000: ₹10 | ₹1001–₹2000: ₹20 | ₹2001–₹3000: ₹30...
              </p>
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="bijliMode"
                  checked={bijliMode === 'acc'}
                  onChange={() => setBijliMode('acc')}
                  className="text-orange-600"
                />
                10-अंकों का खाता संख्या दर्ज करें
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="bijliMode"
                  checked={bijliMode === 'doc'}
                  onChange={() => setBijliMode('doc')}
                  className="text-orange-600"
                />
                पुराने बिल / रसीद की फोटो अपलोड करें
              </label>
            </div>

            {bijliMode === 'acc' ? (
              <div className="max-w-xs">
                <label htmlFor="bijli-acc" className="block text-xs font-bold text-slate-700 mb-1">
                  बिजली बिल खाता संख्या (10 अंक) *
                </label>
                <input
                  id="bijli-acc"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={bijliAccount}
                  onChange={(e) => setBijliAccount(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="उदा. 0123456789"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  पुराने बिजली बिल / उपभोक्ता पर्ची की फोटो *
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleFilePick('bijli_doc', 'Old Electricity Bill', e.target.files?.[0] || null)
                  }
                  className="w-full max-w-md px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                />
                {uploadedFiles['bijli_doc'] && (
                  <p className="text-xs font-semibold text-emerald-700 mt-1">
                    ✓ {uploadedFiles['bijli_doc'].file.name}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Admin-Defined Custom Form Fields */}
        {activeService?.customFields && activeService.customFields.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0a2240]">अतिरिक्त आवश्यक जानकारी</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeService.customFields.map((cf) => (
                <div key={cf.id} className={cf.type === 'textarea' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {cf.label} {cf.required ? '*' : '(वैकल्पिक)'}
                  </label>
                  {cf.type === 'textarea' ? (
                    <textarea
                      rows={2}
                      required={cf.required}
                      value={customValues[cf.id] || ''}
                      onChange={(e) => setCustomValues((p) => ({ ...p, [cf.id]: e.target.value }))}
                      placeholder={cf.placeholder || ''}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  ) : cf.type === 'select' ? (
                    <select
                      required={cf.required}
                      value={customValues[cf.id] || ''}
                      onChange={(e) => setCustomValues((p) => ({ ...p, [cf.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    >
                      <option value="">-- चुनें --</option>
                      {(cf.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={cf.type}
                      required={cf.required}
                      value={customValues[cf.id] || ''}
                      onChange={(e) => setCustomValues((p) => ({ ...p, [cf.id]: e.target.value }))}
                      placeholder={cf.placeholder || ''}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dynamic Document Checklist & Upload Boxes */}
        {activeService && activeDocSpecs.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0a2240] flex items-center gap-2">
                <Upload className="w-4 h-4 text-orange-600" />
                {uploadableDocs.length > 0
                  ? 'आवश्यक दस्तावेज़ सूची व अपलोड'
                  : 'साथ लाने योग्य आवश्यक दस्तावेज़'}
              </h3>
              {uploadableDocs.length > 0 && (
                <span className="text-xs text-slate-500">
                  स्पष्ट फोटो चुनें — ये आपकी PDF रसीद में जुड़ेंगी
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeDocSpecs.map((spec, idx) => {
                const fileKey = `doc_${idx}`;
                const picked = uploadedFiles[fileKey];
                return (
                  <div
                    key={`${spec.name}-${idx}`}
                    className={`rounded-xl border border-dashed p-3.5 bg-slate-50/70 transition-colors ${
                      spec.mandatory
                        ? 'border-l-4 border-l-rose-500 border-slate-300'
                        : 'border-l-4 border-l-orange-400 border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-xs sm:text-sm font-bold text-[#0a2240] leading-snug">
                        {spec.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          spec.mandatory
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-orange-50 text-orange-700 border border-orange-200'
                        }`}
                      >
                        {spec.mandatory ? 'अनिवार्य *' : 'वैकल्पिक'}
                      </span>
                    </div>

                    {spec.allowUpload ? (
                      <>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={(e) =>
                            handleFilePick(fileKey, spec.name, e.target.files?.[0] || null)
                          }
                          className="w-full text-xs text-slate-600 bg-white border border-slate-300 rounded-lg p-1.5 file:mr-2.5 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-[#0a2240] file:text-white hover:file:bg-orange-600 cursor-pointer"
                        />
                        {picked && (
                          <p className="text-[11px] font-semibold text-emerald-700 mt-1.5 flex items-center gap-1 truncate">
                            <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                            {picked.file.name}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        ऑनलाइन अपलोड बंद है — कृपया मूल दस्तावेज़ केंद्र पर साथ लाएं।
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Notes */}
        <div>
          <label htmlFor="csc-details" className="block text-xs font-bold text-slate-700 mb-1.5">
            कार्य का विस्तृत विवरण / नोट (वैकल्पिक)
          </label>
          <textarea
            id="csc-details"
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="यदि कोई विशेष सुधार या आवश्यकता हो तो यहाँ लिखें..."
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white resize-none"
          />
        </div>

        {/* Robot Captcha */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-orange-600" />
            सुरक्षा सत्यापन *
          </p>
          <RobotCaptcha
            verified={captchaVerified}
            onChange={setCaptchaVerified}
            resetSignal={captchaReset}
          />
        </div>

        {/* Live Fee Preview */}
        {activeService && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-emerald-900">
              देय सेवा शुल्क:{' '}
              <span className="font-mono text-base text-[#0a2240]">{feeBreakdown.label}</span>
            </span>
            <span className="text-xs font-semibold text-emerald-800">
              BharatPe UPI मर्चेंट QR द्वारा सुरक्षित भुगतान
            </span>
          </div>
        )}

        {formError && (
          <p className="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5" role="alert">
            {formError}
          </p>
        )}

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-md transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-5 h-5" />
          सुरक्षित भुगतान करें और आवेदन आगे बढ़ाएं
        </button>
      </form>

      {/* Secure Payment Modal (Razorpay Auto-Verify + Optional Manual UPI Fallback) */}
      {payModalOpen && pendingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden text-center">
            <div className="bg-[#0a2240] text-white px-5 py-4 flex items-center justify-between border-b-2 border-orange-500">
              <h3 className="text-base font-serif font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-orange-400" />
                {payMethod === 'razorpay' ? 'सुरक्षित ऑनलाइन भुगतान (Razorpay)' : 'UPI QR भुगतान (मैनुअल सत्यापन)'}
              </h3>
              <button
                type="button"
                disabled={verifying}
                onClick={() => setPayModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[82vh] overflow-y-auto space-y-4">
              {payStage === 'active' && (
                <>
                  <div>
                    <h4 className="text-base font-bold text-[#0a2240]">
                      {pendingApp.task}
                      {pendingApp.qty > 1 ? ` (Qty: ${pendingApp.qty})` : ''}
                    </h4>
                    <p className="text-3xl font-extrabold font-mono text-emerald-700 mt-1">
                      ₹{pendingApp.amount}
                    </p>
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => {
                        setPayError('');
                        setPayMethod('razorpay');
                      }}
                      className={`px-3 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                        payMethod === 'razorpay'
                          ? 'bg-[#0a2240] text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      Razorpay (स्वतः सत्यापित)
                    </button>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => {
                        setPayError('');
                        setPayMethod('upi_manual');
                      }}
                      className={`px-3 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                        payMethod === 'upi_manual'
                          ? 'bg-[#0a2240] text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      UPI QR (मैनुअल)
                    </button>
                  </div>

                  {payMethod === 'razorpay' ? (
                    <div className="space-y-4">
                      {razorpayReady === null ? (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-sm text-slate-600">
                          सुरक्षित भुगतान गेटवे की जांच हो रही है...
                        </div>
                      ) : razorpayReady ? (
                        <>
                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-left space-y-2 text-xs text-emerald-950">
                            <p className="font-bold flex items-center gap-1.5 text-emerald-800">
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                              स्वचालित और सुरक्षित भुगतान सत्यापन
                            </p>
                            <p className="leading-relaxed">
                              PhonePe, Google Pay, Paytm, UPI, डेबिट/क्रेडिट कार्ड या नेटबैंकिंग से भुगतान करें।
                              भुगतान होते ही सर्वर द्वारा स्वतः सत्यापन कर आपकी अधिकृत PDF रसीद तुरंत डाउनलोड हो जाएगी।
                            </p>
                          </div>

                          {payError && (
                            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                              {payError}
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => void handleRazorpayPay()}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 shadow-md transition-colors cursor-pointer"
                          >
                            <Lock className="w-4 h-4" />
                            {verifying
                              ? 'सुरक्षित सत्यापन जारी है...'
                              : `₹${pendingApp.amount} सुरक्षित भुगतान करें (Razorpay)`}
                          </button>
                        </>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-left space-y-2.5 text-xs text-amber-950">
                          <p className="font-bold text-amber-900">
                            Razorpay अभी सक्रिय नहीं है
                          </p>
                          <p className="leading-relaxed">
                            स्वचालित भुगतान के लिए एडमिन द्वारा सर्वर पर <strong>RAZORPAY_KEY_ID</strong> और{' '}
                            <strong>RAZORPAY_KEY_SECRET</strong> सेट किया जाना बाकी है। अभी आप{' '}
                            <strong>UPI QR (मैनुअल)</strong> से भुगतान कर सकते हैं।
                          </p>
                          <button
                            type="button"
                            onClick={() => setPayMethod('upi_manual')}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                            UPI QR से आगे बढ़ें
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl px-4 py-2.5 text-xs text-slate-700">
                        <p className="font-bold text-[#0a2240]">{BHARATPE_MERCHANT_NAME} ({settings.shopName})</p>
                        <p className="font-mono text-[11px] mt-0.5">{BHARATPE_UPI_ID}</p>
                      </div>

                      <div className="inline-block bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-xs">
                        <img
                          src={qrApiUrl}
                          alt="BharatPe UPI QR Code"
                          className="w-48 h-48 mx-auto object-contain"
                        />
                        <p className="text-xs font-semibold text-slate-600 mt-2">
                          PhonePe / GPay / Paytm से स्कैन करें
                        </p>
                      </div>

                      <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        इस विकल्प में संचालक आपके बैंक/UPI खाते में भुगतान का मिलान करेंगे।
                      </p>

                      <div className="text-left">
                        <label htmlFor="csc-utr" className="block text-xs font-bold text-[#0a2240] mb-1.5">
                          12 अंकों का UTR / UPI Ref No. दर्ज करें *
                        </label>
                        <input
                          id="csc-utr"
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={utr}
                          onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                          placeholder="12 अंकों का UTR नंबर"
                          className="w-full px-3 py-2.5 text-center text-base font-mono font-bold tracking-[0.2em] border-2 border-[#0a2240] rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => void handleVerifyManualUtr()}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {verifying ? 'रसीद तैयार हो रही है...' : 'UTR दर्ज करें और रसीद डाउनलोड करें'}
                      </button>
                    </>
                  )}
                </>
              )}

              {payStage === 'failed' && (
                <div className="py-4 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-rose-600 text-white flex items-center justify-center mx-auto shadow-lg">
                    <XCircle className="w-9 h-9" />
                  </div>
                  <h4 className="text-lg font-bold text-rose-700">भुगतान सत्यापन विफल!</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {payError ||
                      'भुगतान पूरा या सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setUtr('');
                      setPayError('');
                      setPayStage('active');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-orange-600 rounded-xl hover:bg-orange-700 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    दोबारा प्रयास करें
                  </button>
                </div>
              )}

              {payStage === 'success' && (
                <div className="py-3 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h4 className="text-lg font-bold text-emerald-800">
                    {pendingApp.paymentProvider === 'razorpay'
                      ? 'भुगतान स्वतः सत्यापित व सफल रहा!'
                      : 'आवेदन दर्ज हुआ और रसीद तैयार है!'}
                  </h4>
                  <p className="text-sm text-slate-600">
                    {pendingApp.paymentProvider === 'razorpay'
                      ? 'Razorpay सर्वर द्वारा भुगतान सत्यापित कर दिया गया है। आपकी अधिकृत पावती रसीद (PDF) डाउनलोड हो रही है।'
                      : 'आपकी पावती रसीद (PDF) डाउनलोड हो रही है। संचालक UPI खाते से UTR का मिलान कर आवेदन आगे बढ़ाएंगे।'}
                  </p>

                  <div className="bg-slate-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-left">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">ट्रैकिंग / रसीद संख्या</p>
                      <p className="text-lg font-mono font-bold text-[#0a2240]">
                        {pendingApp.trackingCode || pendingApp.appId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyRef(pendingApp.trackingCode || pendingApp.appId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#0a2240] bg-white border border-slate-300 rounded-lg hover:bg-orange-50 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedCode ? 'कॉपी हुआ' : 'कॉपी'}
                    </button>
                  </div>

                  {lastPdfBlob && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerReceiptDownload(lastPdfBlob, pendingApp.trackingCode || pendingApp.appId)
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[#0a2240] bg-white border border-[#0a2240]/30 rounded-xl hover:bg-slate-50 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      PDF रसीद दोबारा डाउनलोड करें
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleShareWhatsApp()}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 shadow-md cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    यह रसीद WhatsApp पर संचालक को भेजें
                  </button>

                  {shareNote && (
                    <p className="text-xs font-semibold text-orange-700 bg-orange-50 border border-orange-200 rounded-lg p-2.5">
                      {shareNote}
                    </p>
                  )}

                  {onGoToTrack && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayModalOpen(false);
                        onGoToTrack(pendingApp.trackingCode || pendingApp.appId);
                      }}
                      className="text-xs font-bold text-[#0a2240] underline hover:text-orange-600 cursor-pointer"
                    >
                      लाइव स्टेटस ट्रैक पेज पर जाएं →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
