import { CENTER_STATUS_META, FaqItem, NoticeItem, ServiceItem, SiteSettings } from '../types';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(https?:\/\/|tel:|mailto:)/i.test(val)) return val;
  return '';
}

function digitsOnly(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export function generateStandaloneWebsiteHtml(
  settings: SiteSettings,
  services: ServiceItem[],
  notices: NoticeItem[],
  faqs: FaqItem[]
): string {
  const activeServices = services
    .filter((s) => s.active !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const activeNotices = notices.filter((n) => n.active !== false);
  const activeFaqs = faqs
    .filter((f) => f.active !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const categories = Array.from(new Set(activeServices.map((s) => s.category).filter(Boolean)));
  const waNumber = digitsOnly(settings.whatsapp || settings.phone);
  const telNumber = String(settings.phone || '').replace(/\D/g, '').slice(-10);
  const statusMeta = CENTER_STATUS_META[settings.centerStatus] ?? CENTER_STATUS_META.open;
  const statusColor =
    settings.centerStatus === 'open'
      ? '#34d399'
      : settings.centerStatus === 'break'
        ? '#fbbf24'
        : '#fb7185';
  const exportedDate = new Date().toLocaleDateString('hi-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const safeShop = escapeHtml(settings.shopName);
  const safeRegion = escapeHtml(settings.regionalLabel);
  const safeOwner = escapeHtml(settings.proprietorName);
  const safeHeadline = escapeHtml(settings.heroHeadline);
  const safeHeroDesc = escapeHtml(settings.heroDescription);
  const safeAbout = escapeHtml(settings.aboutText);
  const safeAddress = escapeHtml(settings.address);
  const safeCity = escapeHtml(settings.cityDistrict);
  const safePhone = escapeHtml(settings.phone);
  const safeEmail = escapeHtml(settings.email);
  const safeWeekday = escapeHtml(settings.weekdayHours);
  const safeSunday = escapeHtml(settings.sundayHours);
  const safeDisclaimer = escapeHtml(settings.footerDisclaimer);
  const safeMap = escapeHtml(safeHref(settings.mapUrl));

  const serviceCardsHtml = activeServices
    .map((svc) => {
      const docsHtml = (svc.documents || [])
        .map((d) => `<li>${escapeHtml(d)}</li>`)
        .join('');
      const feeText = svc.fee > 0 ? `₹${svc.fee}` : 'निःशुल्क / नियमानुसार';
      const waMsg = encodeURIComponent(
        `नमस्ते ${settings.shopName}, मुझे "${svc.title}" सेवा के बारे में जानकारी चाहिए।`
      );
      return `
        <article class="card service-card" data-category="${escapeHtml(svc.category)}" data-search="${escapeHtml(`${svc.title} ${svc.subtitle} ${svc.category} ${svc.description}`.toLowerCase())}">
          <div class="service-top">
            <span class="badge">${escapeHtml(svc.category)}</span>
            <span class="fee">${escapeHtml(feeText)}</span>
          </div>
          <h3>${escapeHtml(svc.title)}</h3>
          ${svc.subtitle ? `<p class="subtitle">${escapeHtml(svc.subtitle)}</p>` : ''}
          <p class="desc">${escapeHtml(svc.description)}</p>
          <div class="meta-row">
            ${svc.processingTime ? `<span>समय: <strong>${escapeHtml(svc.processingTime)}</strong></span>` : ''}
            ${svc.feeNote ? `<span>${escapeHtml(svc.feeNote)}</span>` : ''}
          </div>
          ${docsHtml ? `<details class="docs-box"><summary>ज़रूरी दस्तावेज़ (${svc.documents.length})</summary><ul>${docsHtml}</ul></details>` : ''}
          <a class="btn btn-wa btn-sm" href="https://wa.me/${escapeHtml(waNumber)}?text=${waMsg}" target="_blank" rel="noopener noreferrer">व्हाट्सएप पर पूछें</a>
        </article>`;
    })
    .join('\n');

  const categoryButtonsHtml = [
    `<button type="button" class="cat-btn active" data-cat="ALL">सभी (${activeServices.length})</button>`,
    ...categories.map(
      (cat) =>
        `<button type="button" class="cat-btn" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    ),
  ].join('\n        ');

  const noticesHtml = activeNotices.length
    ? activeNotices
        .map((n) => {
          const prioClass =
            n.priority === 'urgent' ? 'prio-urgent' : n.priority === 'important' ? 'prio-important' : 'prio-normal';
          const prioLabel =
            n.priority === 'urgent' ? 'अत्यावश्यक' : n.priority === 'important' ? 'महत्वपूर्ण' : 'सूचना';
          const link = safeHref(n.linkUrl);
          return `
        <article class="card notice-card ${prioClass}">
          <div class="notice-head">
            <span class="prio-tag">${prioLabel}</span>
            <span class="date-tag">${escapeHtml(n.dateLabel)}</span>
          </div>
          <h3>${escapeHtml(n.title)}</h3>
          <p>${escapeHtml(n.body)}</p>
          ${link ? `<a class="link-inline" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">अधिक देखें ↗</a>` : ''}
        </article>`;
        })
        .join('\n')
    : '<p class="empty-msg">अभी कोई सक्रिय सूचना उपलब्ध नहीं है।</p>';

  const faqsHtml = activeFaqs.length
    ? activeFaqs
        .map(
          (f) => `
        <details class="faq-item">
          <summary>${escapeHtml(f.question)}</summary>
          <p>${escapeHtml(f.answer)}</p>
        </details>`
        )
        .join('\n')
    : '<p class="empty-msg">अभी कोई सवाल-जवाब उपलब्ध नहीं है।</p>';

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeShop} — डिजिटल नागरिक सेवाएं</title>
  <meta name="description" content="${safeHeroDesc}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: "Noto Sans Devanagari", Arial, sans-serif;
      background: #f1f5f9;
      color: #1e293b;
      line-height: 1.6;
    }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1180px; margin: 0 auto; padding: 0 18px; }
    .top-bar {
      background: #07192f;
      color: #e2e8f0;
      font-size: 13px;
      padding: 8px 0;
      border-bottom: 1px solid #1e293b;
    }
    .top-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
    .status-dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: ${statusColor}; margin-right: 6px; }
    header {
      position: sticky;
      top: 0;
      z-index: 40;
      background: #ffffff;
      border-top: 4px solid #f97316;
      border-bottom: 1px solid #e2e8f0;
      box-shadow: 0 2px 10px rgba(10,34,64,0.06);
    }
    .nav-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 0; }
    .brand { font-size: 20px; font-weight: 800; color: #0a2240; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 16px; font-size: 14px; font-weight: 700; color: #334155; }
    .nav-links a:hover { color: #ea580c; }
    .hero {
      background: linear-gradient(135deg, #06182e 0%, #0a2240 55%, #10325b 100%);
      color: #ffffff;
      padding: 58px 0;
      border-bottom: 5px solid #f97316;
    }
    .hero-tag { display: inline-block; font-size: 13px; font-weight: 700; color: #fdba74; margin-bottom: 10px; }
    .hero h1 { margin: 0 0 14px; font-size: clamp(26px, 4vw, 42px); line-height: 1.25; }
    .hero p { margin: 0 0 24px; max-width: 720px; font-size: 16px; color: #e2e8f0; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 12px; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 11px 20px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 14px;
      border: none;
      cursor: pointer;
    }
    .btn-sm { padding: 8px 14px; font-size: 13px; margin-top: 10px; width: 100%; }
    .btn-orange { background: #f97316; color: #ffffff; }
    .btn-orange:hover { background: #ea580c; }
    .btn-navy { background: #0a2240; color: #ffffff; }
    .btn-navy:hover { background: #10325b; }
    .btn-wa { background: #047857; color: #ffffff; }
    .btn-wa:hover { background: #065f46; }
    .btn-outline { background: rgba(255,255,255,0.12); color: #ffffff; border: 1px solid rgba(255,255,255,0.35); }
    section { padding: 48px 0; }
    .sec-head { margin-bottom: 24px; }
    .sec-eyebrow { font-size: 12px; font-weight: 800; color: #ea580c; letter-spacing: 0.04em; }
    .sec-head h2 { margin: 4px 0 6px; font-size: clamp(22px, 3vw, 30px); color: #0a2240; }
    .sec-head p { margin: 0; font-size: 14px; color: #475569; }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; align-items: center; }
    .search-input {
      width: 100%;
      max-width: 340px;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      font-size: 15px;
      margin-bottom: 14px;
    }
    .cat-btn {
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0a2240;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .cat-btn.active { background: #0a2240; color: #ffffff; border-color: #0a2240; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-top: 4px solid #f97316;
      border-radius: 14px;
      padding: 18px;
      box-shadow: 0 2px 8px rgba(15,23,42,0.04);
      display: flex;
      flex-direction: column;
    }
    .service-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
    .badge { background: #fff7ed; color: #9a3412; border: 1px solid #fed7aa; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; }
    .fee { font-weight: 800; color: #0a2240; font-size: 15px; }
    .card h3 { margin: 0 0 4px; font-size: 17px; color: #0a2240; }
    .subtitle { margin: 0 0 8px; font-size: 13px; color: #475569; font-weight: 600; }
    .desc { margin: 0 0 10px; font-size: 13.5px; color: #334155; flex: 1; }
    .meta-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; font-size: 12px; color: #475569; padding-top: 8px; border-top: 1px dashed #e2e8f0; }
    .docs-box { margin-top: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; font-size: 12.5px; }
    .docs-box summary { font-weight: 700; color: #0a2240; cursor: pointer; }
    .docs-box ul { margin: 8px 0 0; padding-left: 18px; }
    .notice-card.prio-urgent { border-top-color: #dc2626; }
    .notice-card.prio-important { border-top-color: #d97706; }
    .notice-card.prio-normal { border-top-color: #0a2240; }
    .notice-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; font-weight: 700; }
    .prio-tag { color: #ea580c; }
    .date-tag { color: #64748b; }
    .link-inline { color: #0a2240; font-weight: 700; font-size: 13px; margin-top: 8px; text-decoration: underline; }
    .owner-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 20px; }
    @media (max-width: 780px) { .owner-grid { grid-template-columns: 1fr; } }
    .info-list { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 10px; font-size: 14px; }
    .faq-wrap { max-width: 820px; display: grid; gap: 10px; }
    .faq-item { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 18px; }
    .faq-item summary { font-weight: 700; color: #0a2240; cursor: pointer; font-size: 15px; }
    .faq-item p { margin: 10px 0 0; color: #334155; font-size: 14px; }
    .empty-msg { color: #64748b; font-size: 14px; }
    footer {
      background: #07192f;
      color: #cbd5e1;
      border-top: 4px solid #f97316;
      padding: 32px 0;
      font-size: 13px;
    }
    .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; align-items: center; }
    .footer-title { font-size: 18px; font-weight: 800; color: #ffffff; margin: 0 0 4px; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="top-bar">
    <div class="container top-inner">
      <div><span class="status-dot"></span><strong>${escapeHtml(statusMeta.label)}</strong> · ${safeWeekday}</div>
      <div>
        <a href="tel:${escapeHtml(telNumber)}">कॉल: <strong>${safePhone}</strong></a>
        &nbsp;|&nbsp;
        <a href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer" style="color:#34d399;font-weight:700;">व्हाट्सएप</a>
      </div>
    </div>
  </div>

  <header>
    <div class="container nav-inner">
      <a class="brand" href="#home">${safeShop}</a>
      <nav class="nav-links">
        <a href="#services">सेवाएं</a>
        <a href="#notices">सूचनाएं</a>
        <a href="#owner">संचालक व संपर्क</a>
        <a href="#faq">सवाल-जवाब</a>
      </nav>
    </div>
  </header>

  <main id="home">
    <section class="hero">
      <div class="container">
        <span class="hero-tag">${safeRegion}</span>
        <h1>${safeHeadline}</h1>
        <p>${safeHeroDesc}</p>
        <div class="btn-row">
          <a class="btn btn-orange" href="#services">सभी सेवाएं देखें</a>
          <a class="btn btn-wa" href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer">व्हाट्सएप पर संपर्क करें</a>
          <a class="btn btn-outline" href="tel:${escapeHtml(telNumber)}">कॉल करें: ${safePhone}</a>
        </div>
      </div>
    </section>

    <section id="services">
      <div class="container">
        <div class="sec-head">
          <span class="sec-eyebrow">डिजिटल सेवा सूची</span>
          <h2>उपलब्ध नागरिक सेवाएं (${activeServices.length})</h2>
          <p>अपनी ज़रूरत की सेवा खोजें और आवश्यक दस्तावेज़ों की जानकारी देखें।</p>
        </div>
        <input id="serviceSearch" class="search-input" type="search" placeholder="सेवा का नाम खोजें..." />
        <div class="filter-bar" id="catBar">
          ${categoryButtonsHtml}
        </div>
        <div class="grid" id="servicesGrid">
          ${serviceCardsHtml}
        </div>
      </div>
    </section>

    <section id="notices" style="background:#ffffff;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">
      <div class="container">
        <div class="sec-head">
          <span class="sec-eyebrow">महत्वपूर्ण अपडेट</span>
          <h2>सूचनाएं व घोषणाएं</h2>
        </div>
        <div class="grid">
          ${noticesHtml}
        </div>
      </div>
    </section>

    <section id="owner">
      <div class="container">
        <div class="sec-head">
          <span class="sec-eyebrow">केंद्र परिचय</span>
          <h2>संचालक विवरण व संपर्क पता</h2>
        </div>
        <div class="owner-grid">
          <div class="card">
            <h3>${safeOwner || safeShop}</h3>
            <p class="desc">${safeAbout}</p>
            <div class="btn-row" style="margin-top:12px;">
              <a class="btn btn-navy" href="tel:${escapeHtml(telNumber)}">कॉल करें</a>
              <a class="btn btn-wa" href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer">व्हाट्सएप संदेश</a>
              ${safeMap ? `<a class="btn btn-orange" href="${safeMap}" target="_blank" rel="noopener noreferrer">लोकेशन देखें ↗</a>` : ''}
            </div>
          </div>
          <div class="card">
            <h3>संपर्क जानकारी</h3>
            <ul class="info-list">
              <li><strong>पता:</strong> ${safeAddress}, ${safeCity}</li>
              <li><strong>मोबाइल:</strong> <a href="tel:${escapeHtml(telNumber)}">${safePhone}</a></li>
              ${safeEmail ? `<li><strong>ईमेल:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></li>` : ''}
              <li><strong>समय:</strong> ${safeWeekday}</li>
              ${safeSunday ? `<li><strong>रविवार:</strong> ${safeSunday}</li>` : ''}
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section id="faq" style="padding-top:0;">
      <div class="container">
        <div class="sec-head">
          <span class="sec-eyebrow">सहायता केंद्र</span>
          <h2>अक्सर पूछे जाने वाले सवाल</h2>
        </div>
        <div class="faq-wrap">
          ${faqsHtml}
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container footer-inner">
      <div>
        <p class="footer-title">${safeShop}</p>
        <p style="margin:0;">${safeDisclaimer}</p>
      </div>
      <div style="text-align:right;">
        <div>© ${new Date().getFullYear()} ${safeShop}</div>
        <div style="color:#94a3b8;font-size:12px;">निर्यात दिनांक: ${escapeHtml(exportedDate)}</div>
      </div>
    </div>
  </footer>

  <script>
    (function () {
      var activeCat = 'ALL';
      var searchInput = document.getElementById('serviceSearch');
      var cards = Array.prototype.slice.call(document.querySelectorAll('.service-card'));
      var buttons = Array.prototype.slice.call(document.querySelectorAll('.cat-btn'));

      function applyFilter() {
        var q = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase();
        cards.forEach(function (card) {
          var cat = card.getAttribute('data-category') || '';
          var text = card.getAttribute('data-search') || '';
          var okCat = activeCat === 'ALL' || cat === activeCat;
          var okSearch = !q || text.indexOf(q) !== -1;
          if (okCat && okSearch) card.classList.remove('hidden');
          else card.classList.add('hidden');
        });
      }

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeCat = btn.getAttribute('data-cat') || 'ALL';
          buttons.forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          applyFilter();
        });
      });

      if (searchInput) {
        searchInput.addEventListener('input', applyFilter);
      }
    })();
  </script>
</body>
</html>`;
}
