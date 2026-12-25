/* RideRefine web app — customer side.
   Customers post a request (photos + description, Roman Urdu welcome); project managers reply with offers
   (price + contact); the customer accepts one, pays, and tracks the job. Project managers use pm.html.
   Front-end only: data lives in this browser. See README for what a live launch needs. */
(function () {
  "use strict";

  /* ---------------- Config: edit before launch ---------------- */
  const CONFIG = {
    whatsapp: "923083234711",          // business WhatsApp number (country code, no +)
    city: "Karachi",
    maxPhotos: 6,
    maxPhotoBytes: 15 * 1024 * 1024,
    photoEdge: 1280,                    // longest edge after resizing
    storageKey: "riderefine.v3"
  };

  /* ---------------- Services (no prices: project managers price each request) ---------------- */
  const CAT = {
    mod: { name: "Modification", blurb: "Tinting, wraps, body kits, interior, coating",
      items: ["Tinting", "Wrapping and taping", "Body kits", "Interior styling", "Detailing and coating"] },
    rep: { name: "Repair", blurb: "Servicing, engine, brakes, AC, paint",
      items: ["Service and oil change", "Engine and tuning", "Brakes and suspension", "AC and electrical", "Denting and painting"] },
    other: { name: "Something else", blurb: "Describe any job in your own words", items: [] }
  };
  const STATUS = {
    open: "Waiting for offers", awaiting_payment: "Offer accepted", paid: "Paid, waiting to start", car_received: "Car received",
    in_progress: "Work in progress", qc: "Quality check", ready: "Ready for delivery", delivered: "Delivered", cancelled: "Cancelled"
  };
  const HINT = {
    open: "Project managers are looking at your photos and description. Offers appear below.",
    awaiting_payment: "Pay the agreed price to lock in the job. No work starts before payment.",
    paid: "Parts ordered and technician booked.", car_received: "Your car is at the workshop.",
    in_progress: "Technicians are on the job. Photo updates arrive here.",
    qc: "Your project manager checks the work against what was agreed.", ready: "Collect your car, or it will be dropped off.",
    delivered: "Warranty details are below.", cancelled: "This request was cancelled."
  };
  const FLOW = ["open", "awaiting_payment", "paid", "car_received", "in_progress", "qc", "ready", "delivered"];
  const ALLST = [...FLOW, "cancelled"];
  const PMS = ["Hamza Ali", "Sana Raza", "Bilal Khan"];
  const TIMES = ["10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM"];
  const PAY = ["Bank transfer", "Mobile wallet", "Card"];
  const STEPS = ["Service", "Describe and photos", "You and your car", "When and where", "Review and post"];
  const BRANDS = [
    { a: "Ride", b: "Refine", t: "Modify and repair, managed for you" },
    { a: "Garage", b: "Go", t: "Your garage, one tap away" }
  ];

  /* ---------------- Helpers ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"'`]/g, c => ESC[c]);
  const fmt = n => "PKR " + Math.round(Number(n) || 0).toLocaleString("en-US");
  const str = (v, max) => (typeof v === "string" ? v : "").slice(0, max || 200);
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  const oneOf = (v, list, d) => (list.includes(v) ? v : d);
  const now = () => Date.now();
  const timeStr = t => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const ago = t => { const m = Math.max(1, Math.round((now() - t) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const digits = p => String(p || "").replace(/[^\d]/g, "");
  const ICON = {
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-6.5 8 6.5V20H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    jobs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    acct: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 20c1.2-3.6 4-5 7-5s5.8 1.4 7 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    staff: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10h8M8 14h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  const logo = (size, i) => (i === 1
    ? `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#1C2128"/><path d="M10 23L24 11l14 12v15H10z" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M21 24l8 5-8 5z" fill="#E8452C"/></svg>`
    : `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#E8452C"/><g transform="translate(3.6 5.1) scale(.78)" fill="none" stroke="#15191F" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 26.5L18 35l14.6-18.6" stroke-width="5.5"/><path d="M43.09 13.63A6.3 6.3 0 1 1 35.37 5.91" stroke-width="4.6"/></g></svg>`);
  const wm = i => `<span class="wm">${esc(BRANDS[i].a)}<span>${esc(BRANDS[i].b)}</span></span>`;
  const plate = (p, lg) => p ? `<span class="plate${lg ? " lg" : ""}" aria-label="Number plate ${esc(p)}"><i aria-hidden="true">SINDH</i><b>${esc(p)}</b></span>` : "";
  const nextDays = () => [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }); });
  // Accepts 03XX XXXXXXX or +92 3XX XXXXXXX; stores +923XXXXXXXXX. Returns "" if invalid.
  const normPhone = v => { const d = String(v || "").replace(/[\s()-]/g, ""); const m = d.match(/^(?:\+?92|0)(3\d{9})$/); return m ? "+92" + m[1] : ""; };

  /* ---------------- State ---------------- */
  const newBooking = () => ({ type: "", pk: [], desc: "", cust: { name: "", phone: "" }, car: { make: "", model: "", year: "", plate: "" }, photos: [], area: "", day: "", time: "", pick: false, addr: "", ok: false });
  const seed = () => window.RR_SEED(now());
  let S = { view: "home", step: 0, oid: null, br: 0, theme: "system", bk: newBooking(), errs: {}, payPick: "", ...seed() };

  /* Persist: localStorage can be missing, full or blocked, so every access is guarded. */
  function save() {
    const data = { v: 3, br: S.br, theme: S.theme, n: S.n, orders: S.orders, bk: S.bk, step: S.step };
    try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(data)); }
    catch (e) {
      try { // storage full: keep everything except photos
        const lite = { ...data, bk: { ...data.bk, photos: [] }, orders: data.orders.map(o => ({ ...o, photos: [], updates: o.updates.map(u => ({ ...u, p: "" })) })) };
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(lite));
        toast("Storage is full, so photos weren't saved on this device.");
      } catch (e2) { /* storage unavailable: app still works for this session */ }
    }
  }
  const okPhoto = p => typeof p === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) && p.length < 3e6;
  const cleanCar = c => ({ make: str(c && c.make, 40), model: str(c && c.model, 40), year: str(c && c.year, 4), plate: str(c && c.plate, 12) });
  const cleanCust = c => ({ name: str(c && c.name, 60), phone: str(c && c.phone, 16) });
  const cleanOffer = f => f && typeof f === "object" && PMS.includes(f.pm) ? { id: str(f.id, 20), pm: f.pm, price: int(f.price, 500, 5e6, 0), days: int(f.days, 1, 60, 1), phone: str(f.phone, 16), note: str(f.note, 400), t: int(f.t, 0, 1e14, now()) } : null;
  function cleanOrder(o) { // rebuild from untrusted storage with a whitelist
    if (!o || typeof o !== "object" || !/^JOB-\d{1,7}$/.test(o.id)) return null;
    return {
      id: o.id, mine: !!o.mine, type: oneOf(o.type, ["mod", "rep", "other"], "other"), title: str(o.title, 160),
      services: Array.isArray(o.services) ? o.services.slice(0, 10).map(x => str(x, 60)) : [], desc: str(o.desc, 1000),
      car: cleanCar(o.car), cust: cleanCust(o.cust), area: str(o.area, 80),
      photos: Array.isArray(o.photos) ? o.photos.filter(okPhoto).slice(0, CONFIG.maxPhotos) : [],
      day: str(o.day, 30), time: oneOf(o.time, TIMES, ""), pick: !!o.pick, addr: str(o.addr, 200),
      status: oneOf(o.status, ALLST, "open"), offers: Array.isArray(o.offers) ? o.offers.slice(0, 20).map(cleanOffer).filter(x => x && x.price) : [],
      pm: oneOf(o.pm, PMS, ""), price: int(o.price, 0, 1e8, 0), pay: oneOf(o.pay, PAY, ""), paid: int(o.paid, 0, 1e8, 0), paySent: !!o.paySent,
      created: int(o.created, 0, 1e14, now()),
      qc: { scope: !!(o.qc && o.qc.scope), clean: !!(o.qc && o.qc.clean), photos: !!(o.qc && o.qc.photos) },
      log: Array.isArray(o.log) ? o.log.slice(-100).map(l => ({ x: str(l && l.x, 300), t: int(l && l.t, 0, 1e14, now()) })) : [],
      msgs: Array.isArray(o.msgs) ? o.msgs.slice(-200).map(m => ({ f: m && m.f === "me" ? "me" : "pm", x: str(m && m.x, 500), t: int(m && m.t, 0, 1e14, now()) })) : [],
      updates: Array.isArray(o.updates) ? o.updates.slice(-30).map(u => ({ p: okPhoto(u && u.p) ? u.p : "", x: str(u && u.x, 300), t: int(u && u.t, 0, 1e14, now()) })) : []
    };
  }
  function load() {
    let d; try { d = JSON.parse(localStorage.getItem(CONFIG.storageKey) || "null"); } catch (e) { d = null; }
    if (!d || d.v !== 3) return;
    S.br = int(d.br, 0, BRANDS.length - 1, 0); S.theme = oneOf(d.theme, ["system", "light"], "system");
    if (Array.isArray(d.orders)) S.orders = d.orders.map(cleanOrder).filter(Boolean);
    S.n = Math.max(int(d.n, 1000, 9999999, 1045), ...S.orders.map(o => +o.id.slice(4) + 1));
    const b = d.bk || {};
    S.bk = { type: oneOf(b.type, ["mod", "rep", "other"], ""), pk: Array.isArray(b.pk) ? [...new Set(b.pk.filter(i => Number.isInteger(i) && i >= 0 && i < 5))] : [],
      desc: str(b.desc, 1000), cust: cleanCust(b.cust), car: cleanCar(b.car), photos: Array.isArray(b.photos) ? b.photos.filter(okPhoto).slice(0, CONFIG.maxPhotos) : [],
      area: str(b.area, 80), day: str(b.day, 30), time: oneOf(b.time, TIMES, ""), pick: !!b.pick, addr: str(b.addr, 200), ok: false };
    if (!nextDays().includes(S.bk.day)) S.bk.day = ""; // drop days that have passed
    S.step = S.bk.type ? int(d.step, 0, 4, 0) : 0;
  }
  const services = b => b.type === "other" ? [] : b.pk.map(i => CAT[b.type].items[i]).filter(Boolean);
  const titleOf = b => services(b).join(" + ") || (b.desc.trim().split(/\s+/).slice(0, 6).join(" ") + (b.desc.trim().split(/\s+/).length > 6 ? "…" : ""));

  /* ---------------- Views ---------------- */
  const statusPill = s => `<span class="pill ${s === "delivered" ? "done" : ["open", "awaiting_payment", "cancelled"].includes(s) ? "wait" : ""}">${esc(STATUS[s])}</span>`;
  const mini = o => { const k = FLOW.indexOf(o.status); return `<span class="mini" aria-hidden="true">${FLOW.map((_, i) => `<span class="${i <= k ? "on" : ""}"></span>`).join("")}</span>`; };
  const carName = c => [c.make, c.model, c.year].filter(Boolean).join(" ");
  const ticket = (o, cur) => `<button class="ticket" data-a="open" data-v="${esc(o.id)}"${cur ? ' aria-current="true"' : ""}>
    <h3>${esc(o.title)}</h3>${statusPill(o.status)}
    <span class="meta"><span>${esc(carName(o.car))}</span>${plate(o.car.plate)}<span>${esc(o.id)}</span>${o.status === "open" ? `<span class="offercount">${o.offers.length} offer${o.offers.length === 1 ? "" : "s"}</span>` : o.pm ? `<span>PM ${esc(o.pm)}</span>` : ""}</span>${o.status === "cancelled" ? "" : mini(o)}</button>`;

  /* One app, two kinds of user. The choice is remembered on this device. */
  const ROLE_KEY = "riderefine.role";
  const getRole = () => { try { return localStorage.getItem(ROLE_KEY) || ""; } catch (e) { return ""; } };
  const setRole = r => { try { localStorage.setItem(ROLE_KEY, r); } catch (e) { /* storage blocked: choice lasts this visit */ } };
  function welcome() {
    return `<section class="welcome">
      <div class="wlogo">${logo(64, S.br)}${wm(S.br)}</div>
      <h1>How are you using ${esc(BRANDS[S.br].a + BRANDS[S.br].b)}?</h1>
      <p class="muted">You can switch at any time from Account.</p>
      <div class="roles">
        <button class="role" data-a="role" data-v="customer"><b>I own a car</b><span class="muted small">Post your car's job with photos, compare offers from project managers and track the work.</span></button>
        <button class="role" data-a="role" data-v="pm"><b>I'm a project manager</b><span class="muted small">See new requests, send your price and contact, and run the jobs you win.</span></button>
      </div></section>`;
  }

  function home() {
    const active = S.orders.filter(o => o.mine && !["delivered", "cancelled"].includes(o.status));
    return `<section class="hero">
      <svg class="trails" viewBox="0 0 400 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M40 330C150 250 240 150 430 90" stroke="#E8452C" stroke-width="12" opacity=".3"/><path d="M40 330C150 250 240 150 430 90" stroke="#FF6A4F" stroke-width="2.2"/><path d="M110 340C210 270 290 200 430 160" stroke="#E8452C" stroke-width="1.6" opacity=".7"/><path d="M0 300C110 210 190 100 430 30" stroke="#FFFFFF" stroke-width="1" opacity=".18"/></g></svg>
      <h1><span class="l">Post your</span> <span class="l">car’s job.</span> <span class="l red">Get offers.</span></h1>
      <p>Add photos and describe the problem in your own words, Roman Urdu is fine. Project managers in ${esc(CONFIG.city)} send you their price and contact. You pick one.</p>
      <div class="ctas"><button class="btn" data-a="start" data-v="mod">Modification</button><button class="btn ghost" data-a="start" data-v="rep">Repair</button></div>
      <div class="promise"><span>Free to post</span><span>Compare offers</span><span>No work before payment</span></div>
    </section>
    ${active.length ? `<h2 class="section">Your active ${active.length > 1 ? "requests" : "request"}</h2><div class="joblist">${active.slice(0, 3).map(o => ticket(o)).join("")}</div>` : ""}
    <h2 class="section">How it works</h2>
    <ol class="steps-list">
      <li><div><h3>Post your request</h3><p class="muted small">Photos plus a description of what your car needs.</p></div></li>
      <li><div><h3>Get offers</h3><p class="muted small">Project managers reply with a price, what's included and their number.</p></div></li>
      <li><div><h3>Accept and pay</h3><p class="muted small">Pick the offer you like. Work starts once payment is confirmed.</p></div></li>
      <li><div><h3>Track it to delivery</h3><p class="muted small">Your project manager posts every stage and photo here.</p></div></li>
    </ol>
    <h2 class="section">Something else?</h2>
    <button class="opt" data-a="start" data-v="other"><span><h3>Describe any job</h3><span class="muted small">Not on the list? Explain it in your own words and get offers anyway.</span></span></button>`;
  }

  const fieldErr = k => S.errs[k] ? `<p class="err" id="e-${k}">${esc(S.errs[k])}</p>` : "";
  const fld = (k, label, val, attrs, hint) => `<label class="field${S.errs[k] ? " bad" : ""}" for="f-${k}"><span>${label}</span>
    <input id="f-${k}" ${/type=/.test(attrs || "") ? "" : 'type="text" '}data-k="${k}" value="${esc(val)}" ${attrs || ""}${S.errs[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : ""}>${hint ? `<small>${hint}</small>` : ""}${fieldErr(k)}</label>`;

  function book() {
    const b = S.bk, s = S.step;
    let h = `<div class="stepper five" aria-hidden="true">${STEPS.map((_, i) => `<span class="${i <= s ? "on" : ""}"></span>`).join("")}</div>
      <p class="stepmeta">Step ${s + 1} of ${STEPS.length}: ${STEPS[s]}</p><div class="step">`;
    if (s === 0) {
      h += `<h2>What does your car need?</h2><p class="lead">Pick a type, then tick any services that apply. Not sure? Skip the services and just describe it next.</p><div role="radiogroup" aria-label="Service type">` +
        ["mod", "rep", "other"].map(k => `<button class="opt" role="radio" aria-checked="${b.type === k}" data-a="type" data-v="${k}"><span><h3>${CAT[k].name}</h3><span class="muted small">${CAT[k].blurb}</span></span><span class="tick round">${ICON.check}</span></button>`).join("") + `</div>`;
      if (b.type && b.type !== "other") h += `<h3 class="subhead">${CAT[b.type].name} services</h3><div class="chips">` +
        CAT[b.type].items.map((p, i) => `<button class="chip" role="checkbox" aria-checked="${b.pk.includes(i)}" data-a="pk" data-v="${i}">${esc(p)}</button>`).join("") + `</div>`;
    }
    if (s === 1) {
      h += `<h2>Describe it and add photos</h2><p class="lead">The clearer the photos and description, the more accurate the offers. Write in English or Roman Urdu.</p>
        <label class="field${S.errs.desc ? " bad" : ""}" for="f-desc"><span>What needs doing?</span><textarea id="f-desc" data-k="desc" maxlength="1000" rows="5" placeholder="Misaal: AC on karne par thandi hawa sirf 10 minute aati hai, phir garam ho jati hai. Compressor se awaaz bhi aati hai.">${esc(b.desc)}</textarea><small>Mention when it started, any noises or warning lights, and what you want done.</small>${fieldErr("desc")}</label>
        <h3 class="subhead">Photos</h3><p class="muted small">Add 1 to ${CONFIG.maxPhotos}: the problem area up close, plus one of the whole car.</p>
        <div class="photos">${b.photos.map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Car photo ${i + 1}"><button data-a="rmphoto" data-v="${i}" aria-label="Remove photo ${i + 1}">×</button></div>`).join("")}</div>
        ${b.photos.length < CONFIG.maxPhotos ? `<label class="upload"><input id="pf" type="file" accept="image/jpeg,image/png,image/webp" multiple>+ Add photos <span class="muted small">(${b.photos.length}/${CONFIG.maxPhotos})</span></label>` : `<p class="muted small">Photo limit reached.</p>`}
        ${fieldErr("photos")}<p class="muted small">Photos are resized and location data is removed before they're saved.</p>`;
    }
    if (s === 2) h += `<h2>You and your car</h2><p class="lead">Project managers see your car and area. Your name and number are shared only with the one whose offer you accept.</p><div class="form-grid">` +
      fld("cust.name", "Your name", b.cust.name, 'maxlength="60" autocomplete="name" placeholder="Full name"') +
      fld("cust.phone", "Mobile number", b.cust.phone, 'type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="0300 1234567"', "Pakistani mobile number") +
      fld("car.make", "Make", b.car.make, 'maxlength="40" autocomplete="off" placeholder="Honda"') +
      fld("car.model", "Model", b.car.model, 'maxlength="40" autocomplete="off" placeholder="Civic"') +
      fld("car.year", "Year (optional)", b.car.year, 'inputmode="numeric" maxlength="4" placeholder="2018"') +
      fld("car.plate", "Number plate (optional)", b.car.plate, 'maxlength="12" autocapitalize="characters" placeholder="ABC-123"') + `</div>`;
    if (s === 3) {
      const ds = nextDays();
      h += `<h2>When and where?</h2><p class="lead">Your preferred slot. The project manager confirms it after you accept an offer.</p>` +
        fld("area", "Your area", b.area, 'maxlength="80" autocomplete="address-level3" placeholder="Gulistan-e-Jauhar"', "Helps nearby project managers find your request") +
        `<h3>Day</h3><div class="chips" role="radiogroup" aria-label="Day">` +
        ds.map(d => `<button class="chip" role="radio" aria-checked="${b.day === d}" data-a="day" data-v="${esc(d)}">${esc(d)}</button>`).join("") +
        `</div><h3>Time</h3><div class="chips" role="radiogroup" aria-label="Time">` + TIMES.map(t => `<button class="chip" role="radio" aria-checked="${b.time === t}" data-a="time" data-v="${t}">${t}</button>`).join("") + `</div>${fieldErr("slot")}
        <button class="opt" aria-pressed="${b.pick}" data-a="pick"><span><h3>I'd like pickup and drop-off</h3><span class="muted small">Project managers include it in their price if they offer it.</span></span><span class="tick">${ICON.check}</span></button>` +
        (b.pick ? fld("addr", "Pickup address", b.addr, 'maxlength="200" autocomplete="street-address" placeholder="House, street, area"') : "");
    }
    if (s === 4) {
      h += `<h2>Review and post</h2><p class="lead">Posting is free. You only pay after you accept an offer.</p>
        <div class="card"><h3>${esc(titleOf(b))}</h3>
        <p class="small">${esc(b.desc)}</p>
        ${b.photos.length ? `<div class="photos">${b.photos.slice(0, 4).map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Photo ${i + 1}"></div>`).join("")}</div>` : ""}
        <p class="muted small">${esc(carName(b.car))}${b.car.plate ? " (" + esc(b.car.plate) + ")" : ""}. ${esc(b.area)}. ${esc(b.day)} at ${esc(b.time)}${b.pick ? ". Pickup requested." : "."}</p></div>
        <label class="check"><input type="checkbox" id="f-ok" data-a="ok" ${b.ok ? "checked" : ""}><span>I agree to the service terms, and understand that my name and number go only to the project manager whose offer I accept.</span></label>${fieldErr("final")}`;
    }
    const last = s === STEPS.length - 1;
    h += `</div><div class="actionbar"><button class="btn ghost back" data-a="back">Back</button><span class="due">Posting is<b>Free</b></span>
      <button class="btn" data-a="${last ? "confirm" : "next"}">${last ? "Post request" : "Continue"}</button></div>`;
    return `<div class="book"><div>${h}</div><aside class="rail" aria-label="Request summary">${summary()}</aside></div>`;
  }

  function summary() {
    const b = S.bk;
    return `<div class="card"><h3>Your request</h3><p class="muted small">${b.type ? CAT[b.type].name : "No service chosen yet"}</p>
      ${services(b).length ? `<div class="hr"></div><ul class="plain">${services(b).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${b.photos.length ? `<p class="muted small">${b.photos.length} photo${b.photos.length === 1 ? "" : "s"} added</p>` : ""}
      ${b.car.make ? `<div class="hr"></div><p class="small">${esc(carName(b.car))}</p>${b.car.plate ? `<p class="stack">${plate(b.car.plate)}</p>` : ""}` : ""}
      ${b.day && b.time ? `<p class="muted small">${esc(b.day)} at ${esc(b.time)}</p>` : ""}
      <div class="hr"></div><div class="row total"><span>Price</span><span>By offer</span></div></div>
      <div class="card"><h3>How pricing works</h3><p class="muted small">Project managers review your photos and send offers with a price, what's included, a timeline and their contact number. Compare them and accept the one you like.</p></div>`;
  }

  function jobsView() {
    const mine = S.orders.filter(x => x.mine), o = mine.find(x => x.id === S.oid);
    const list = mine.length
      ? `<div class="joblist">${mine.map(x => ticket(x, x.id === S.oid)).join("")}</div><p class="stack"><button class="btn ghost block" data-a="tab" data-v="book">Post another request</button></p>`
      : `<div class="card empty"><h3>No requests yet</h3><p class="muted">Post your car's job and offers from project managers will show up here.</p><button class="btn" data-a="tab" data-v="book">Post a request</button></div>`;
    const wide = window.matchMedia("(min-width:1000px)").matches;
    if (!wide) return o ? `<p><button class="link" data-a="closejob">All requests</button></p><br>${job(o)}` : `<h2>Your requests</h2><br>${list}`;
    return `<div class="jobs"><div><h2>Your requests</h2><br>${list}</div><div>${o ? job(o) : `<div class="card empty"><h3>Select a request</h3><p class="muted">Open one to see its offers, progress and chat.</p></div>`}</div></div>`;
  }

  function offerCard(o, f) {
    const wa = `https://wa.me/${digits(f.phone)}?text=${encodeURIComponent(`Hi ${f.pm.split(" ")[0]}, I saw your offer of ${fmt(f.price)} on RideRefine for ${o.title} (${o.id}).`)}`;
    return `<article class="offer">
      <div class="ohead"><span class="avatar" aria-hidden="true">${esc(f.pm.split(" ").map(x => x[0]).join(""))}</span><div><h3>${esc(f.pm)}</h3><p class="muted small">RideRefine project manager · ${ago(f.t)}</p></div><div class="oprice">${fmt(f.price)}<small>${f.days} day${f.days === 1 ? "" : "s"}</small></div></div>
      <p class="onote">${esc(f.note)}</p>
      <div class="ocontact"><a class="btn sm ghost" href="tel:${esc(f.phone)}">Call ${esc(f.phone)}</a><a class="btn sm wa" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a><button class="btn sm" data-a="accept" data-v="${esc(f.id)}">Accept offer</button></div>
    </article>`;
  }

  function job(o) {
    const k = FLOW.indexOf(o.status), acc = o.offers.find(f => f.pm === o.pm);
    let top = "";
    if (o.status === "open") {
      const offers = o.offers.slice().sort((a, b) => a.price - b.price);
      top = `<section class="offers"><div class="row"><h3>${offers.length ? `${offers.length} offer${offers.length === 1 ? "" : "s"}` : "Waiting for offers"}</h3>${offers.length > 1 ? `<span class="muted small">Lowest price first</span>` : ""}</div>
        ${offers.length ? offers.map(f => offerCard(o, f)).join("") : `<p class="muted">Project managers are reviewing your photos. Offers usually arrive within a few hours.</p>`}
        <p class="muted small">Accepting shares your name and number with that project manager only.</p>
        <button class="link small" data-a="cancel" data-v="${esc(o.id)}">${S.armCancel === o.id ? "Tap again to cancel this request" : "Cancel request"}</button></section>`;
    } else if (o.status === "awaiting_payment") {
      top = `<div class="callout"><h3>Offer accepted</h3><div class="big">${fmt(o.price)}</div><p>${esc(o.pm)}'s price for this job. Work starts once payment is confirmed.</p>
        ${o.paySent ? `<p class="sent">Payment sent by ${esc(o.pay)}. ${esc(o.pm.split(" ")[0])} confirms it once it reaches the account.</p>`
          : `<div class="chips paychips" role="radiogroup" aria-label="Payment method">${PAY.map(p => `<button class="chip" role="radio" aria-checked="${S.payPick === p}" data-a="paymethod" data-v="${p}">${p}</button>`).join("")}</div>
             <button class="btn" data-a="pay" data-v="${esc(o.id)}">I've paid ${fmt(o.price)}</button>`}</div>`;
    } else if (o.status === "delivered") top = `<div class="callout"><h3>Delivered</h3><p>Your work and parts are under warranty. Keep this job ID for any claim: ${esc(o.id)}.</p><button class="btn" data-a="rebook">Post another request</button></div>`;
    else if (o.status === "cancelled") top = `<div class="card"><h3>Request cancelled</h3><p class="muted small">You can post a new request at any time.</p></div>`;
    const pmCard = o.pm && acc ? `<div class="card"><div class="pm"><span class="avatar" aria-hidden="true">${esc(o.pm.split(" ").map(x => x[0]).join(""))}</span><div><h3>${esc(o.pm)}</h3><p class="muted small">Your project manager · ${esc(acc.phone)}</p></div></div>
        <div class="pm btns"><a class="btn sm ghost" href="tel:${esc(acc.phone)}">Call</a><a class="btn wa sm" href="https://wa.me/${esc(digits(acc.phone))}?text=${encodeURIComponent(`Hi ${o.pm.split(" ")[0]}, this is about job ${o.id} (${o.title}).`)}" target="_blank" rel="noopener noreferrer">WhatsApp ${esc(o.pm.split(" ")[0])}</a></div>
        <div class="hr"></div><p class="small"><b>Agreed:</b> ${esc(acc.note)}</p></div>` : "";
    const showTrack = !["open", "cancelled"].includes(o.status);
    return `<div class="jobhead"><h2>${esc(o.title)}</h2>${statusPill(o.status)}</div>
      <div class="platerow">${plate(o.car.plate, true)}<span class="muted small">${esc(carName(o.car))}<br>${esc(o.id)}, posted ${ago(o.created)}</span></div>
      ${top}
      <div class="two"><div>
      ${pmCard}
      ${showTrack ? `<div class="card"><h3>Progress</h3><p class="muted small">${esc(HINT[o.status])}</p><br><ol class="track">${FLOW.slice(1).map((s, j) => { const i = j + 1; return `<li class="${i < k ? "done" : i === k ? "now" : ""}"${i === k ? ' aria-current="step"' : ""}><span class="dot">${i < k ? ICON.check : ""}</span><span>${esc(STATUS[s])}${i === k ? `<small>Current stage</small>` : ""}</span></li>`; }).join("")}</ol></div>` : ""}
      <div class="card"><h3>Your request</h3><p class="small">${esc(o.desc)}</p>${o.services.length ? `<p class="muted small">${esc(o.services.join(", "))}</p>` : ""}<p class="muted small">${esc(o.area)}${o.day ? `. ${esc(o.day)} at ${esc(o.time)}` : ""}${o.pick ? ". Pickup requested." : "."}</p>
        ${o.photos.length ? `<div class="photos">${o.photos.map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Your photo ${i + 1}"></div>`).join("")}</div>` : ""}</div>
      </div><div>
      ${o.pm ? `<div class="card"><h3>Chat with ${esc(o.pm.split(" ")[0])}</h3><p class="muted small">Anything agreed here is your written record.</p>
        <div class="chat" id="chat" aria-live="polite">${o.msgs.map(m => `<div class="msg ${m.f === "me" ? "me" : ""}">${esc(m.x)}<time>${timeStr(m.t)}</time></div>`).join("")}</div>
        <form class="compose" data-f="send"><label class="sr" for="cm">Message</label><input id="cm" type="text" maxlength="500" placeholder="Write a message" autocomplete="off"><button class="btn sm" type="submit">Send</button></form></div>` : ""}
      ${o.updates.length ? `<div class="card"><h3>Updates from the workshop</h3><br>${o.updates.map(u => `<div class="update">${u.p ? `<img src="${esc(u.p)}" alt="Workshop photo">` : `<span></span>`}<p class="small">${esc(u.x)}<br><span class="muted">${timeStr(u.t)}</span></p></div>`).join("")}</div>` : ""}
      ${o.price ? `<div class="card"><h3>Payment</h3><div class="lines"><div class="row"><span>Agreed price</span><span>${fmt(o.price)}</span></div></div><div class="hr"></div><div class="row total"><span>Paid</span><span>${fmt(o.paid)}</span></div></div>` : ""}
      </div></div>`;
  }

  function account() {
    const th = [["system", "Dark"], ["light", "Light"]];
    return `<h2>Account</h2><br>
      <div class="card"><h3>Appearance</h3><p class="muted small">Choose how the app looks.</p><br><div class="seg" role="radiogroup" aria-label="Theme">${th.map(t => `<button role="radio" aria-checked="${S.theme === t[0]}" data-a="theme" data-v="${t[0]}">${t[1]}</button>`).join("")}</div></div>
      <div class="card"><h3>Brand preview</h3><p class="muted small">Compare the two names under consideration across the app.</p><br><div class="brands" role="radiogroup" aria-label="Brand">${BRANDS.map((x, i) => `<button class="opt" role="radio" aria-checked="${S.br === i}" data-a="brand" data-v="${i}">${logo(56, i)}${wm(i)}</button>`).join("")}</div></div>
      <div class="card"><h3>Project manager?</h3><p class="muted small">Switch this device to the project manager portal to see new requests, send offers and run your jobs.</p><br><button class="btn dark" data-a="role" data-v="pm">Switch to project manager</button></div>
      <div class="card"><h3>Privacy</h3><p class="muted small">Your requests, car details and photos stay on this device.</p><br><a class="btn ghost" href="privacy.html">Read the privacy policy</a></div>
      <div class="card"><h3>Demo data</h3><p class="muted small">Requests are stored only on this device.</p><br><button class="btn ghost" data-a="reset">${S.armReset ? "Tap again to confirm" : "Clear all requests"}</button></div>`;
  }

  /* ---------------- Render ---------------- */
  const NAV = [["home", "Home", "home"], ["book", "Post", "book"], ["jobs", "Requests", "jobs"], ["account", "Account", "acct"]];
  function applyTheme() { const d = document.documentElement; if (S.theme === "system") delete d.dataset.theme; else d.dataset.theme = S.theme; }
  function render(opts) {
    opts = opts || {};
    const keepScroll = opts.keep ? document.scrollingElement.scrollTop : 0;
    const act = document.activeElement, focusKey = act && act.dataset ? (act.dataset.a ? `[data-a="${act.dataset.a}"]${act.dataset.v != null ? `[data-v="${CSS.escape(act.dataset.v)}"]` : ""}` : act.id ? "#" + CSS.escape(act.id) : "") : "";
    const view = !S.role ? welcome() : S.view === "book" ? book() : S.view === "jobs" ? jobsView() : S.view === "account" ? account() : home();
    const cur = S.view;
    const navBtns = () => NAV.map(n => `<button data-a="tab" data-v="${n[0]}"${cur === n[0] ? ' aria-current="page"' : ""}>${ICON[n[2]]}<span>${n[1]}</span></button>`).join("");
    const titles = { home: "Home", book: "Post a request", jobs: "Your requests", account: "Account" };
    document.title = `${titles[S.view]} | ${BRANDS[S.br].a}${BRANDS[S.br].b}`;
    $("#app").innerHTML = `
      <aside class="side" aria-label="Main"><button class="brand" data-a="tab" data-v="home" aria-label="${esc(BRANDS[S.br].a + BRANDS[S.br].b)} home">${logo(38, S.br)}${wm(S.br)}</button><p class="tag">${esc(BRANDS[S.br].t)}</p>
        <nav>${navBtns()}</nav><span class="grow"></span><button class="side-link" data-a="role" data-v="pm">${ICON.staff}Project manager portal</button></aside>
      <header class="topbar"><button class="brand" data-a="tab" data-v="home" aria-label="Home">${logo(32, S.br)}${wm(S.br)}</button></header>
      <main class="main" id="main">${view}</main>
      ${S.role ? `<nav class="tabbar" aria-label="Main">${navBtns()}</nav>` : ""}`;
    document.scrollingElement.scrollTop = opts.keep ? keepScroll : 0;
    if (opts.keep && focusKey) { const el = $(focusKey); if (el) el.focus({ preventScroll: true }); }
    if (opts.focus) { const el = $(opts.focus); if (el) el.focus(); }
    const chat = $("#chat"); if (chat) chat.scrollTop = chat.scrollHeight;
  }

  let tTimer, saveTimer;
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tTimer); tTimer = setTimeout(() => t.classList.remove("show"), 2800); }

  /* ---------------- Validation ---------------- */
  function validate() {
    const b = S.bk, s = S.step, e = {}, y = new Date().getFullYear();
    if (s === 0 && !b.type) e.final = "Choose a type of service.";
    if (s === 1) { if (b.desc.trim().length < 15) e.desc = "Describe the job in a sentence or two."; if (!b.photos.length) e.photos = "Add at least one photo so project managers can price it."; }
    if (s === 2) {
      if (b.cust.name.trim().length < 2) e["cust.name"] = "Add your name.";
      if (!normPhone(b.cust.phone)) e["cust.phone"] = "Use a Pakistani mobile number, like 0300 1234567.";
      if (!b.car.make.trim()) e["car.make"] = "Add the make.";
      if (!b.car.model.trim()) e["car.model"] = "Add the model.";
      if (b.car.year && !(/^\d{4}$/.test(b.car.year) && +b.car.year >= 1960 && +b.car.year <= y + 1)) e["car.year"] = `Use a year between 1960 and ${y + 1}.`;
      if (b.car.plate && !/^[A-Za-z]{1,4}[- ]?\d{1,4}$/.test(b.car.plate.trim())) e["car.plate"] = "Use letters then numbers, like ABC-123.";
    }
    if (s === 3) { if (b.area.trim().length < 3) e.area = "Add your area."; if (!b.day || !b.time) e.slot = "Pick a day and a time."; if (b.pick && b.addr.trim().length < 8) e.addr = "Add a full pickup address."; }
    if (s === 4 && !b.ok) e.final = "Accept the terms to post your request.";
    return e;
  }

  /* ---------------- Photos: resize + re-encode (strips EXIF/GPS) ---------------- */
  function toJpeg(file) {
    return new Promise((res, rej) => {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error("type"));
      if (file.size > CONFIG.maxPhotoBytes) return rej(new Error("size"));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, CONFIG.photoEdge / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
      img.src = url;
    });
  }
  async function addPhotos(files, target) {
    let skipped = 0;
    for (const f of files) {
      if (target.length >= CONFIG.maxPhotos) { skipped++; continue; }
      try { target.push(await toJpeg(f)); } catch (e) { skipped++; }
    }
    if (skipped) toast(`${skipped} photo${skipped > 1 ? "s" : ""} skipped. Use JPG, PNG or WebP under 15 MB, up to ${CONFIG.maxPhotos} photos.`);
  }

  /* ---------------- Actions ---------------- */
  const ord = id => S.orders.find(o => o.id === id);
  function act(a, v) {
    const b = S.bk, keep = ["pk", "day", "time", "pick", "paymethod", "brand", "theme", "rmphoto", "type"].includes(a);
    switch (a) {
      case "role": if (v === "pm") { setRole("pm"); location.href = "pm.html"; return; } if (v === "customer") { setRole("customer"); S.role = "customer"; S.view = "home"; } break;
      case "tab": S.armReset = false; S.view = v; if (v === "jobs" && !window.matchMedia("(min-width:1000px)").matches) S.oid = null; if (v === "book" && !b.type) S.step = 0; S.errs = {}; break;
      case "start": S.bk = newBooking(); S.bk.type = v; S.step = v === "other" ? 1 : 0; S.view = "book"; S.errs = {}; break;
      case "rebook": S.bk = newBooking(); S.step = 0; S.view = "book"; break;
      case "type": if (b.type !== v) { b.type = v; b.pk = []; } S.errs = {}; break;
      case "pk": { const i = +v; b.pk = b.pk.includes(i) ? b.pk.filter(x => x !== i) : [...b.pk, i].sort(); break; }
      case "rmphoto": b.photos.splice(+v, 1); break;
      case "day": b.day = v; break;
      case "time": b.time = v; break;
      case "pick": b.pick = !b.pick; break;
      case "paymethod": if (PAY.includes(v)) S.payPick = v; break;
      case "accept": {
        const o = ord(S.oid); if (!o || o.status !== "open") return;
        const f = o.offers.find(x => x.id === v); if (!f) return;
        o.pm = f.pm; o.price = f.price; o.status = "awaiting_payment";
        o.log.push({ x: `Offer from ${f.pm} accepted: ${fmt(f.price)}`, t: now() });
        o.msgs.push({ f: "pm", x: `Thanks for choosing my offer. Once your payment of ${fmt(f.price)} reaches us I'll confirm your slot${o.day ? ` for ${o.day} at ${o.time}` : ""}.`, t: now() });
        S.payPick = ""; toast(`Offer accepted. ${f.pm} is your project manager.`); break;
      }
      case "pay": { const o = ord(v); if (!o || o.status !== "awaiting_payment" || o.paySent) return;
        if (!S.payPick) { toast("Choose how you paid first."); return; }
        o.pay = S.payPick; o.paySent = true; o.msgs.push({ f: "me", x: `I've paid ${fmt(o.price)} by ${o.pay}.`, t: now() });
        o.log.push({ x: "Customer reported payment", t: now() }); toast("Payment sent. Your project manager will confirm it."); break; }
      case "cancel": { const o = ord(v); if (!o || o.status !== "open") return;
        if (S.armCancel !== v) { S.armCancel = v; render({ keep: true }); return; }
        S.armCancel = ""; o.status = "cancelled"; o.log.push({ x: "Request cancelled by customer", t: now() }); toast("Request cancelled."); break; }
      case "ok": b.ok = !b.ok; break;
      case "back": S.errs = {}; if (S.step > 0) S.step--; else S.view = "home"; break;
      case "next": { S.errs = validate(); if (Object.keys(S.errs).length) { const first = Object.keys(S.errs)[0]; render({ keep: true, focus: $(`#f-${CSS.escape(first)}`) ? `#f-${CSS.escape(first)}` : null }); toast(Object.values(S.errs)[0]); return; } S.step = Math.min(STEPS.length - 1, S.step + 1); break; }
      case "confirm": {
        S.errs = validate(); if (Object.keys(S.errs).length) { render({ keep: true }); toast(Object.values(S.errs)[0]); return; }
        const id = "JOB-" + S.n++;
        S.orders.unshift({
          id, mine: true, type: b.type, services: services(b), title: titleOf(b), desc: b.desc.trim(),
          cust: { name: b.cust.name.trim(), phone: normPhone(b.cust.phone) }, car: { ...b.car, plate: b.car.plate.trim().toUpperCase() },
          photos: b.photos.slice(), area: b.area.trim(), day: b.day, time: b.time, pick: b.pick, addr: b.addr.trim(),
          status: "open", offers: [], pm: "", price: 0, pay: "", paid: 0, paySent: false, qc: {}, created: now(),
          log: [{ x: "Request posted", t: now() }], msgs: [], updates: []
        });
        S.oid = id; S.view = "jobs"; S.bk = newBooking(); S.step = 0; save(); render(); toast("Request posted. Offers will appear here."); return;
      }
      case "open": S.oid = v; S.view = "jobs"; S.armCancel = ""; break;
      case "closejob": S.oid = null; break;
      case "brand": S.br = int(v, 0, BRANDS.length - 1, 0); break;
      case "theme": S.theme = oneOf(v, ["system", "light"], "system"); applyTheme(); break;
      case "reset": if (!S.armReset) { S.armReset = true; render({ keep: true }); toast("Tap again to clear every request. This can't be undone."); return; } S.armReset = false; try { localStorage.removeItem(CONFIG.storageKey); } catch (e) {} S = { ...S, ...seed(), orders: [], bk: newBooking(), step: 0, oid: null, errs: {} }; toast("All requests cleared."); break;
      default: return;
    }
    save(); render({ keep });
  }

  /* ---------------- Events ---------------- */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-a]"); if (!t || t.tagName === "INPUT") return;
    e.preventDefault(); act(t.dataset.a, t.dataset.v);
  });
  document.addEventListener("change", async e => {
    const t = e.target;
    if (t.dataset.a === "ok") { S.bk.ok = t.checked; S.errs = {}; save(); return; }
    if (t.id === "pf" && t.files.length) { await addPhotos([...t.files], S.bk.photos); delete S.errs.photos; save(); render({ keep: true }); return; }
  });
  document.addEventListener("input", e => {
    const k = e.target.dataset.k; if (!k) return;
    const max = +e.target.getAttribute("maxlength") || 500, val = e.target.value.slice(0, max), p = k.split(".");
    if (p.length === 2 && (p[0] === "car" || p[0] === "cust") && p[1] in S.bk[p[0]]) S.bk[p[0]][p[1]] = val;
    else if (["desc", "area", "addr"].includes(k)) S.bk[k] = val;
    if (S.errs[k]) { delete S.errs[k]; e.target.removeAttribute("aria-invalid"); const er = $("#e-" + CSS.escape(k)); if (er) er.remove(); const f = e.target.closest(".field"); if (f) f.classList.remove("bad"); }
    clearTimeout(saveTimer); saveTimer = setTimeout(save, 300);
  });
  document.addEventListener("submit", e => {
    const f = e.target; e.preventDefault();
    if (f.dataset.f === "send") {
      const o = ord(S.oid), i = $("#cm"), text = i.value.trim().slice(0, 500); if (!o || !o.pm || !text) return;
      o.msgs.push({ f: "me", x: text, t: now() }); save(); render({ keep: true, focus: "#cm" });
    }
  });
  window.addEventListener("resize", (() => { let w = window.matchMedia("(min-width:1000px)").matches; return () => { const n = window.matchMedia("(min-width:1000px)").matches; if (n !== w) { w = n; if (S.view === "jobs") render({ keep: true }); } }; })());
  // Android back button / browser back: step back inside the app before leaving it
  window.addEventListener("popstate", () => {
    if (S.view === "book" && S.step > 0) { S.step--; } else if (S.view === "jobs" && S.oid && !window.matchMedia("(min-width:1000px)").matches) { S.oid = null; } else if (S.view !== "home") { S.view = "home"; } else { history.back(); return; }
    history.pushState(null, ""); render();
  });

  // The portal (pm.html) writes to the same store; refresh when it changes in another tab.
  // Only requests are refreshed, so a half-typed request in this tab is never overwritten.
  window.addEventListener("storage", e => {
    if (e.key !== CONFIG.storageKey) return;
    let d; try { d = JSON.parse(e.newValue || "null"); } catch (x) { return; }
    if (!d || !Array.isArray(d.orders)) return;
    S.orders = d.orders.map(cleanOrder).filter(Boolean);
    S.n = Math.max(S.n, int(d.n, 1000, 9999999, 1045), ...S.orders.map(o => +o.id.slice(4) + 1));
    if (!document.activeElement || !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) render({ keep: true });
  });

  S.role = getRole();
  if (S.role === "pm") { location.replace("pm.html"); return; }
  load(); applyTheme(); history.pushState(null, ""); render();
  if ("serviceWorker" in navigator && location.protocol === "https:" && location.hostname !== "appassets.androidplatform.net" && window.self === window.top) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
