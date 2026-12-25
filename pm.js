/* RideRefine project manager portal.
   Project managers see open requests, send offers (price, what's included, timeline, contact number),
   and run the jobs whose offers customers accept. Shares one store with the customer app (app.js).
   Front-end only: profiles are demo profiles, and data lives in this browser. */
(function () {
  "use strict";

  const KEY = "riderefine.v3", MAX_PHOTO = 15 * 1024 * 1024, EDGE = 1280, BIZ = "+923083234711";
  const PMS = ["Hamza Ali", "Sana Raza", "Bilal Khan"];
  const TIMES = ["10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM"];
  const PAY = ["Bank transfer", "Mobile wallet", "Card"];
  const STATUS = {
    open: "Waiting for offers", awaiting_payment: "Offer accepted", paid: "Paid, waiting to start", car_received: "Car received",
    in_progress: "Work in progress", qc: "Quality check", ready: "Ready for delivery", delivered: "Delivered", cancelled: "Cancelled"
  };
  const FLOW = ["open", "awaiting_payment", "paid", "car_received", "in_progress", "qc", "ready", "delivered"];
  const ALLST = [...FLOW, "cancelled"];
  // One forward move per stage, with the button label and the message the customer receives.
  const MOVE = {
    paid: { to: "car_received", btn: "Mark car received", msg: "Your car has arrived at the workshop." },
    car_received: { to: "in_progress", btn: "Start work", msg: "Work has started on your car. I'll post photos as it goes." },
    in_progress: { to: "qc", btn: "Send to quality check", msg: "The work is done. I'm now checking it against what we agreed." },
    qc: { to: "ready", btn: "Mark ready for delivery", msg: "" },
    ready: { to: "delivered", btn: "Confirm handover", msg: "Your car has been handed over. Thank you for choosing RideRefine. Your work and parts are under warranty: keep this job ID for any claim." }
  };
  const BACKABLE = ["car_received", "in_progress", "qc", "ready"];
  const QC = [["scope", "Work matches what was agreed in the offer"], ["clean", "Car cleaned and test-driven, no new damage"], ["photos", "Final photos posted for the customer"]];
  const FILTERS = [
    ["requests", "New requests"], ["offers", "My open offers"], ["action", "Needs action"],
    ["workshop", "In the workshop"], ["ready", "Ready for delivery"], ["delivered", "Delivered"], ["all", "All my jobs"]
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
  const when = t => { const d = new Date(t), td = new Date(); const same = d.toDateString() === td.toDateString();
    return (same ? "" : d.toLocaleDateString("en-US", { day: "numeric", month: "short" }) + ", ") + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
  const ago = t => { const m = Math.max(1, Math.round((now() - t) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const initials = n => n.split(" ").map(x => x[0]).join("").slice(0, 2);
  const first = n => (n || "").split(" ")[0];
  const carName = c => [c.make, c.model, c.year].filter(Boolean).join(" ");
  const digits = p => String(p || "").replace(/[^\d]/g, "");
  const normPhone = v => { const d = String(v || "").replace(/[\s()-]/g, ""); const m = d.match(/^(?:\+?92|0)(3\d{9})$/); return m ? "+92" + m[1] : ""; };
  const plate = (p, lg) => p ? `<span class="plate${lg ? " lg" : ""}" aria-label="Number plate ${esc(p)}"><i aria-hidden="true">SINDH</i><b>${esc(p)}</b></span>` : "";
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LOGO = '<svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#E8452C"/><g transform="translate(3.6 5.1) scale(.78)" fill="none" stroke="#15191F" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 26.5L18 35l14.6-18.6" stroke-width="5.5"/><path d="M43.09 13.63A6.3 6.3 0 1 1 35.37 5.91" stroke-width="4.6"/></g></svg>';

  /* ---------------- Store (shared with the customer app) ---------------- */
  const okPhoto = p => typeof p === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) && p.length < 3e6;
  const cleanOffer = f => f && typeof f === "object" && PMS.includes(f.pm) ? { id: str(f.id, 20), pm: f.pm, price: int(f.price, 500, 5e6, 0), days: int(f.days, 1, 60, 1), phone: str(f.phone, 16), note: str(f.note, 400), t: int(f.t, 0, 1e14, now()) } : null;
  function cleanOrder(o) {
    if (!o || typeof o !== "object" || !/^JOB-\d{1,7}$/.test(o.id)) return null;
    const c = o.car || {}, u = o.cust || {}, q = o.qc || {};
    return {
      id: o.id, mine: !!o.mine, type: oneOf(o.type, ["mod", "rep", "other"], "other"), title: str(o.title, 160),
      services: Array.isArray(o.services) ? o.services.slice(0, 10).map(x => str(x, 60)) : [], desc: str(o.desc, 1000),
      car: { make: str(c.make, 40), model: str(c.model, 40), year: str(c.year, 4), plate: str(c.plate, 12) },
      cust: { name: str(u.name, 60), phone: str(u.phone, 16) }, area: str(o.area, 80),
      photos: Array.isArray(o.photos) ? o.photos.filter(okPhoto).slice(0, 6) : [],
      day: str(o.day, 30), time: oneOf(o.time, TIMES, ""), pick: !!o.pick, addr: str(o.addr, 200),
      status: oneOf(o.status, ALLST, "open"), offers: Array.isArray(o.offers) ? o.offers.slice(0, 20).map(cleanOffer).filter(x => x && x.price) : [],
      pm: oneOf(o.pm, PMS, ""), price: int(o.price, 0, 1e8, 0), pay: oneOf(o.pay, PAY, ""), paid: int(o.paid, 0, 1e8, 0), paySent: !!o.paySent,
      created: int(o.created, 0, 1e14, now()), qc: { scope: !!q.scope, clean: !!q.clean, photos: !!q.photos },
      msgs: Array.isArray(o.msgs) ? o.msgs.slice(-200).map(m => ({ f: m && m.f === "me" ? "me" : "pm", x: str(m && m.x, 500), t: int(m && m.t, 0, 1e14, now()) })) : [],
      updates: Array.isArray(o.updates) ? o.updates.slice(-30).map(x => ({ p: okPhoto(x && x.p) ? x.p : "", x: str(x && x.x, 300), t: int(x && x.t, 0, 1e14, now()) })) : [],
      log: Array.isArray(o.log) ? o.log.slice(-100).map(l => ({ x: str(l && l.x, 300), t: int(l && l.t, 0, 1e14, now()) })) : []
    };
  }
  function readRaw() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { d = null; }
    if (!d || d.v !== 3 || !Array.isArray(d.orders)) { const s = window.RR_SEED(now()); d = { v: 3, n: s.n, orders: s.orders }; writeRaw(d); }
    return d;
  }
  function writeRaw(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
    catch (e) { toast("This device's storage is full. Remove some photos and try again."); return false; }
  }
  const allOrders = () => readRaw().orders.map(cleanOrder).filter(Boolean);
  // Always re-read before writing so a change made in the customer app meanwhile isn't lost.
  function mutate(id, fn, { open } = {}) {
    const d = readRaw(), orders = d.orders.map(cleanOrder).filter(Boolean), o = orders.find(x => x.id === id);
    if (!o) { toast("That request no longer exists."); return false; }
    if (!open && o.pm !== P.pm) { toast("That job is not assigned to you."); return false; }
    if (fn(o) === false) return false;
    return writeRaw({ ...d, orders });
  }
  const myPhone = () => { try { return localStorage.getItem("riderefine.pmphone." + P.pm) || BIZ; } catch (e) { return BIZ; } };
  const setMyPhone = p => { try { localStorage.setItem("riderefine.pmphone." + P.pm, p); } catch (e) { /* ignore */ } };

  /* ---------------- What a job needs from the manager ---------------- */
  const myOffer = o => o.offers.find(f => f.pm === P.pm);
  const replied = o => o.pm === P.pm && o.msgs.length && o.msgs[o.msgs.length - 1].f === "me";
  function todo(o) {
    if (o.pm !== P.pm) return "";
    if (o.status === "awaiting_payment") return o.paySent ? `Confirm ${fmt(o.price)} payment` : "";
    if (o.status === "paid") return "Receive the car";
    if (o.status === "qc") return "Finish quality check";
    if (o.status === "ready") return "Hand over the car";
    return "";
  }
  const needs = o => !!todo(o) || replied(o);
  const isNewReq = o => o.status === "open" && !myOffer(o);
  const inFilter = (o, f) => {
    if (f === "requests") return isNewReq(o);
    if (f === "offers") return o.status === "open" && !!myOffer(o);
    if (o.pm !== P.pm) return false;
    return f === "all" ? true : f === "action" ? needs(o)
      : f === "workshop" ? ["awaiting_payment", "paid", "car_received", "in_progress", "qc"].includes(o.status) : o.status === f;
  };

  /* ---------------- State ---------------- */
  let P = { pm: "", filter: "requests", q: "", oid: null, back: false, editOffer: false };
  try { P.pm = oneOf(sessionStorage.getItem("riderefine.pm"), PMS, ""); } catch (e) { /* no session storage */ }
  const wide = () => window.matchMedia("(min-width:1000px)").matches;

  /* ---------------- Views ---------------- */
  function pickProfile() {
    const orders = allOrders();
    const reqs = orders.filter(o => o.status === "open").length;
    return `<main class="pick-wrap" id="main">
      <div class="pick-head">${LOGO}<span class="wm">RideRefine</span></div>
      <h1>Who's working today?</h1>
      <p class="muted">${reqs} open request${reqs === 1 ? "" : "s"} waiting for offers. Pick your profile to see them and your jobs.</p>
      <div class="profiles">${PMS.map(n => { const mine = orders.filter(o => o.pm === n && !["delivered", "cancelled"].includes(o.status)).length;
        return `<button class="profile" data-a="login" data-v="${esc(n)}"><span class="avatar lg">${esc(initials(n))}</span><b>${esc(n)}</b>
          <span class="muted small">${mine} active job${mine === 1 ? "" : "s"}</span></button>`; }).join("")}</div>
      <p class="muted small demo-note">Demo profiles. The live portal will use a staff login.</p>
      <p><button class="link" data-a="tocustomer">Switch to the customer app</button></p>
    </main>`;
  }
  const pill = s => `<span class="pill ${s === "delivered" ? "done" : ["open", "awaiting_payment", "cancelled"].includes(s) ? "wait" : ""}">${esc(STATUS[s])}</span>`;
  function card(o) {
    const t = todo(o), mo = myOffer(o);
    const tag = o.status === "open" ? (mo ? `Your offer: ${fmt(mo.price)}` : `New request · ${o.offers.length} offer${o.offers.length === 1 ? "" : "s"} so far`) : t || (replied(o) ? "Customer replied" : "");
    return `<button class="jcard${o.id === P.oid ? " on" : ""}${o.status === "open" && !mo ? " fresh" : ""}" data-a="open" data-v="${esc(o.id)}"${o.id === P.oid ? ' aria-current="true"' : ""}>
      <span class="jrow"><b>${esc(o.title)}</b>${pill(o.status)}</span>
      <span class="jrow muted small"><span>${esc(o.area)} · ${esc(carName(o.car))}</span>${plate(o.car.plate)}</span>
      ${tag ? `<span class="todo">${esc(tag)}</span>` : ""}
      <span class="muted tiny">${esc(o.id)} · posted ${ago(o.created)}</span></button>`;
  }

  function offerForm(o) {
    const mo = myOffer(o);
    return `<form class="quote" data-f="offer" data-v="${esc(o.id)}">
      <div class="form-grid"><label class="field" for="oprice"><span>Your price (PKR)</span><input id="oprice" type="number" inputmode="numeric" min="500" max="5000000" step="100" required value="${mo ? mo.price : ""}"><small>Include parts, labour${o.pick ? " and pickup" : ""}.</small></label>
      <label class="field" for="odays"><span>Days to finish</span><input id="odays" type="number" inputmode="numeric" min="1" max="60" required value="${mo ? mo.days : 1}"></label></div>
      <label class="field" for="onote"><span>What's included</span><textarea id="onote" rows="3" maxlength="400" required placeholder="Parts, work and warranty included, and anything not included">${mo ? esc(mo.note) : ""}</textarea></label>
      <label class="field" for="ophone"><span>Your contact number</span><input id="ophone" type="tel" inputmode="tel" maxlength="16" required value="${esc(mo ? mo.phone : myPhone())}"><small>Shown to the customer with your offer.</small></label>
      <div class="acts"><button class="btn" type="submit">${mo ? "Update offer" : "Send offer"}</button>${mo ? `<button class="btn ghost" type="button" data-a="withdraw" data-v="${esc(o.id)}">Withdraw offer</button>` : ""}${P.editOffer ? `<button class="btn ghost" type="button" data-a="editoffer">Cancel</button>` : ""}</div></form>`;
  }

  function nextStep(o) {
    const firstName = first(o.cust.name) || "The customer";
    const note = `<label class="field" for="note"><span>Note to the customer (optional)</span><textarea id="note" rows="2" maxlength="300" placeholder="Added to the update message"></textarea></label>`;
    switch (o.status) {
      case "open": {
        const mo = myOffer(o);
        if (mo && !P.editOffer) return `<p>You offered <b>${fmt(mo.price)}</b> (${mo.days} day${mo.days === 1 ? "" : "s"}). ${o.offers.length - 1 ? `${o.offers.length - 1} other offer${o.offers.length - 1 === 1 ? "" : "s"} on this request.` : "No other offers yet."} The customer's contact details appear here if they accept.</p>
          <div class="acts"><button class="btn ghost" data-a="editoffer">Change offer</button><button class="btn ghost" data-a="withdraw" data-v="${esc(o.id)}">Withdraw offer</button></div>`;
        return `<p>Study the photos and description, then send your price. ${o.offers.length ? `${o.offers.length} other project manager${o.offers.length === 1 ? " has" : "s have"} already offered.` : "You'd be the first to offer."}</p>${offerForm(o)}`;
      }
      case "awaiting_payment":
        return o.paySent
          ? `<p>${esc(firstName)} accepted your offer and says they paid <b>${fmt(o.price)}</b> by ${esc(o.pay || "bank transfer")}. Check that it reached the account, then confirm.</p>
             <div class="acts"><button class="btn" data-a="confirmpay" data-v="${esc(o.id)}">Confirm ${fmt(o.price)} received</button></div>`
          : `<p>${esc(firstName)} accepted your offer of <b>${fmt(o.price)}</b>. Waiting for payment. No work starts before payment.</p>
             <div class="acts"><button class="btn ghost" data-a="remind" data-v="${esc(o.id)}">Send payment reminder</button><button class="btn ghost" data-a="confirmpay" data-v="${esc(o.id)}">Payment received another way</button></div>`;
      case "qc":
        return `<p>Tick each check before the car is marked ready.</p>
          <div class="qc">${QC.map(([k, l]) => `<button class="qcitem" role="checkbox" aria-checked="${o.qc[k]}" data-a="qc" data-v="${k}"><span class="tick">${CHECK}</span>${esc(l)}</button>`).join("")}</div>
          ${note}<div class="acts"><button class="btn" data-a="advance" data-v="${esc(o.id)}"${QC.every(([k]) => o.qc[k]) ? "" : " disabled"}>${MOVE.qc.btn}</button></div>`;
      case "ready":
        return `<p>${o.pick ? `Drop off at <b>${esc(o.addr)}</b>.` : "Customer collects from the workshop."} Confirm only once the car is with the customer.</p>
          <label class="check"><input type="checkbox" id="handover"><span>The car is with the customer and nothing is owed.</span></label>
          ${note}<div class="acts"><button class="btn" data-a="advance" data-v="${esc(o.id)}">${MOVE.ready.btn}</button></div>`;
      case "delivered": return `<p>Job closed. ${fmt(o.paid)} received.</p>`;
      case "cancelled": return `<p>The customer cancelled this request.</p>`;
      default: {
        const m = MOVE[o.status];
        const hint = o.status === "paid" ? `<p>${o.pick ? `Pickup from <b>${esc(o.addr)}</b>` : "Customer drops the car off"}${o.day ? ` on <b>${esc(o.day)}, ${esc(o.time)}</b>` : ""}.</p>`
          : o.status === "in_progress" && !o.updates.length ? `<p class="warn">No photo updates yet. Customers trust jobs they can see: post one below before moving on.</p>` : "";
        return `${hint}${note}<div class="acts"><button class="btn" data-a="advance" data-v="${esc(o.id)}">${m.btn}</button></div>`;
      }
    }
  }

  function detail(o) {
    const k = FLOW.indexOf(o.status), mine = o.pm === P.pm, phone = digits(o.cust.phone);
    const photos = o.photos.length ? `<div class="photos">${o.photos.map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Customer photo ${i + 1}"></div>`).join("")}</div>` : `<p class="muted small">No photos on this demo request.</p>`;
    return `${!wide() ? `<p><button class="link" data-a="close">All jobs</button></p>` : ""}
      <div class="dhead"><div><p class="muted small">${esc(o.id)} · posted ${ago(o.created)}</p><h2>${esc(o.title)}</h2></div>${pill(o.status)}</div>
      <div class="dplate">${plate(o.car.plate, true)}<span>${esc(carName(o.car))}<br><span class="muted small">${esc(o.area)}${o.services.length ? ` · ${esc(o.services.join(", "))}` : ""}</span></span></div>

      <section class="next" aria-labelledby="nx"><h3 id="nx">${o.status === "open" ? (myOffer(o) ? "Your offer" : "Send an offer") : ["delivered", "cancelled"].includes(o.status) ? "Done" : "Next step"}</h3>${nextStep(o)}
        ${mine && BACKABLE.includes(o.status) ? (P.back
          ? `<form class="backf" data-f="back" data-v="${esc(o.id)}"><label class="field" for="reason"><span>Why move it back to ${esc(STATUS[FLOW[k - 1]])}?</span><input id="reason" type="text" maxlength="200" required placeholder="Shared with the customer"></label><div class="acts"><button class="btn ghost" type="submit">Move back</button><button class="btn ghost" type="button" data-a="back">Cancel</button></div></form>`
          : `<button class="link small" data-a="back">Move back a stage</button>`) : ""}
      </section>

      <div class="dgrid"><div>
        <div class="card"><h3>The customer's request</h3><p class="desc">${esc(o.desc)}</p>${photos}
          <p class="small">${o.day ? `<b>Preferred slot:</b> ${esc(o.day)}, ${esc(o.time)}<br>` : ""}<b>${o.pick ? "Pickup requested" : "Customer brings the car"}</b>${o.pick && mine ? `: ${esc(o.addr)}` : ""}</p></div>
        ${mine ? `<div class="card"><h3>Customer</h3><p><b>${esc(o.cust.name)}</b><br><span class="muted">${esc(o.cust.phone)}</span></p>
          ${phone ? `<div class="acts"><a class="btn sm ghost" href="tel:+${esc(phone)}">Call</a><a class="btn sm wa" href="https://wa.me/${esc(phone)}?text=${encodeURIComponent(`Hi ${first(o.cust.name)}, this is ${first(P.pm)} from RideRefine about job ${o.id}.`)}" target="_blank" rel="noopener noreferrer">WhatsApp</a></div>` : ""}</div>`
          : o.status === "open" ? `<div class="card"><h3>Customer</h3><p class="muted small">Name and number are shared with you if the customer accepts your offer.</p></div>` : ""}
        ${mine ? `<div class="card"><h3>Progress</h3><ol class="track">${FLOW.slice(1).map((s, j) => { const i = j + 1; return `<li class="${i < k ? "done" : i === k ? "now" : ""}"${i === k ? ' aria-current="step"' : ""}><span class="dot">${i < k ? CHECK : ""}</span><span>${esc(STATUS[s])}</span></li>`; }).join("")}</ol></div>
          <div class="card"><h3>Payment</h3><div class="lines"><div class="row"><span>Agreed price</span><span>${fmt(o.price)}</span></div><div class="row"><span>Method</span><span>${esc(o.pay || "Not yet")}</span></div></div><div class="hr"></div><div class="row total"><span>Received</span><span>${fmt(o.paid)}</span></div></div>` : ""}
      </div><div>
        ${mine ? `<div class="card"><h3>Chat with ${esc(first(o.cust.name) || "the customer")}</h3>
          <div class="chat" id="chat" aria-live="polite">${o.msgs.map(m => `<div class="msg ${m.f === "pm" ? "me" : ""}">${esc(m.x)}<time>${m.f === "pm" ? "You" : esc(first(o.cust.name) || "Customer")}, ${when(m.t)}</time></div>`).join("") || `<p class="muted small">No messages yet.</p>`}</div>
          <form class="compose" data-f="send" data-v="${esc(o.id)}"><label class="sr" for="cm">Message</label><input id="cm" type="text" maxlength="500" placeholder="Write to the customer" autocomplete="off"><button class="btn sm" type="submit">Send</button></form></div>` : ""}
        ${mine && !["delivered", "cancelled"].includes(o.status) && k >= FLOW.indexOf("car_received") ? `<div class="card"><h3>Post a photo update</h3>
          <form data-f="update" data-v="${esc(o.id)}"><label class="field" for="ucap"><span>Caption</span><input id="ucap" type="text" maxlength="200" placeholder="For example: first coat of ceramic done"></label>
          <label class="upload"><input id="uimg" type="file" accept="image/jpeg,image/png,image/webp">Choose a photo</label><p class="muted small" id="uname"></p><div class="acts"><button class="btn sm" type="submit">Post update</button></div></form></div>` : ""}
        ${mine && o.updates.length ? `<div class="card"><h3>Photo updates</h3>${o.updates.slice().reverse().map(u => `<div class="update">${u.p ? `<img src="${esc(u.p)}" alt="Workshop photo">` : "<span></span>"}<p class="small">${esc(u.x)}<br><span class="muted">${when(u.t)}</span></p></div>`).join("")}</div>` : ""}
        ${mine ? `<div class="card"><h3>Activity</h3><ol class="log">${o.log.slice().reverse().map(l => `<li><span>${esc(l.x)}</span><time>${when(l.t)}</time></li>`).join("") || `<li class="muted">Nothing yet.</li>`}</ol></div>` : ""}
      </div></div>`;
  }

  function portal() {
    const all = allOrders().filter(o => o.status === "open" || o.pm === P.pm);
    const q = P.q.trim().toLowerCase();
    const shown = all.filter(o => inFilter(o, P.filter)).filter(o => !q || [o.id, o.car.plate, carName(o.car), o.cust.name, o.area, o.title, o.desc].join(" ").toLowerCase().includes(q))
      .sort((a, b) => (needs(b) - needs(a)) || (b.created - a.created));
    const o = all.find(x => x.id === P.oid);
    const emptyMsg = { requests: ["No new requests", "New customer requests will show up here."], offers: ["No open offers", "Offers you send stay here until the customer decides."], action: ["You're all caught up", "Payments to confirm and cars to receive will show up here."] }[P.filter] || ["No jobs here", "Try another filter or search."];
    const list = `<div class="search"><label class="sr" for="q">Search</label><input id="q" type="search" placeholder="Search by job, plate, car, area or customer" value="${esc(P.q)}" autocomplete="off"></div>
      <div class="jlist">${shown.map(card).join("") || `<div class="empty"><h3>${q ? "No matches" : emptyMsg[0]}</h3><p class="muted small">${q ? "Try another search." : emptyMsg[1]}</p></div>`}</div>`;
    const filters = FILTERS.map(([k, l]) => { const n = all.filter(x => inFilter(x, k)).length;
      return `<button class="fbtn" data-a="filter" data-v="${k}"${P.filter === k ? ' aria-current="true"' : ""}><span>${l}</span><b class="${(k === "action" || k === "requests") && n ? "hot" : ""}">${n}</b></button>`; }).join("");
    const body = wide()
      ? `<aside class="filters" aria-label="Filters">${filters}</aside><section class="list" aria-label="Requests and jobs">${list}</section><section class="detail" aria-label="Details">${o ? detail(o) : `<div class="empty big"><h3>Select a request or job</h3><p class="muted">Pick one on the left to send an offer or update it.</p></div>`}</section>`
      : o ? `<section class="detail" aria-label="Details">${detail(o)}</section>`
      : `<nav class="filters" aria-label="Filters">${filters}</nav><section class="list" aria-label="Requests and jobs">${list}</section>`;
    return `<header class="ptop">${LOGO}<span class="wm">RideRefine</span><span class="ptag">Project manager portal</span><span class="grow"></span>
        <span class="me"><span class="avatar">${esc(initials(P.pm))}</span><span class="mename">${esc(P.pm)}</span></span><button class="btn sm ghost" data-a="logout">Switch profile</button></header>
      <main class="pgrid" id="main">${body}</main>`;
  }

  /* ---------------- Render ---------------- */
  const KEEP_IDS = ["q", "cm", "note", "oprice", "odays", "onote", "ophone", "ucap", "reason"];
  function render(opts) {
    opts = opts || {};
    const y = document.scrollingElement.scrollTop, a = document.activeElement;
    const keepId = a && a.id && KEEP_IDS.includes(a.id) ? a.id : "";
    const caret = keepId && typeof a.selectionStart === "number" ? a.selectionStart : null;
    const drafts = {}; KEEP_IDS.filter(id => id !== "q").forEach(id => { const el = $("#" + id); if (el && el.value) drafts[id] = el.value; });
    document.title = P.pm ? `${P.oid ? P.oid + " | " : ""}Project manager portal | RideRefine` : "Project manager portal | RideRefine";
    $("#portal").innerHTML = P.pm ? portal() : pickProfile();
    if (opts.keepDrafts !== false) Object.keys(drafts).forEach(id => { const el = $("#" + id); if (el && !el.value) el.value = drafts[id]; });
    if (opts.keep) document.scrollingElement.scrollTop = y;
    if (keepId) { const el = $("#" + keepId); if (el) { el.focus({ preventScroll: true }); if (caret != null && el.setSelectionRange && el.type !== "number" && el.type !== "tel") try { el.setSelectionRange(caret, caret); } catch (e) {} } }
    if (opts.focus) { const el = $(opts.focus); if (el) el.focus(); }
    const c = $("#chat"); if (c) c.scrollTop = c.scrollHeight;
  }
  let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 3000); }

  /* ---------------- Actions ---------------- */
  const say = (o, x) => o.msgs.push({ f: "pm", x, t: now() });
  const logx = (o, x) => o.log.push({ x, t: now() });
  const noteText = () => { const n = $("#note"); return n ? n.value.trim().slice(0, 300) : ""; };

  function act(a, v) {
    switch (a) {
      case "login": if (!PMS.includes(v)) return; P = { ...P, pm: v, oid: null, filter: "requests", q: "" }; try { sessionStorage.setItem("riderefine.pm", v); } catch (e) {} break;
      case "tocustomer": try { localStorage.setItem("riderefine.role", "customer"); sessionStorage.removeItem("riderefine.pm"); } catch (e) {} location.href = "index.html"; return;
      case "logout": P = { ...P, pm: "", oid: null }; try { sessionStorage.removeItem("riderefine.pm"); } catch (e) {} break;
      case "filter": P.filter = v; P.oid = wide() ? P.oid : null; break;
      case "open": P.oid = v; P.back = false; P.editOffer = false; render({ keepDrafts: false }); document.scrollingElement.scrollTop = 0; history.pushState({ job: v }, ""); return;
      case "close": P.oid = null; break;
      case "editoffer": P.editOffer = !P.editOffer; break;
      case "back": P.back = !P.back; break;
      case "withdraw": {
        if (mutate(v, o => { if (o.status !== "open" || !myOffer(o)) return false; o.offers = o.offers.filter(f => f.pm !== P.pm); logx(o, `Offer from ${P.pm} withdrawn`); }, { open: true })) { P.editOffer = false; toast("Offer withdrawn."); }
        break;
      }
      case "qc": { const id = P.oid; if (!mutate(id, o => { if (o.status !== "qc" || !(v in o.qc)) return false; o.qc[v] = !o.qc[v]; })) return; render({ keep: true }); return; }
      case "remind": {
        if (mutate(v, o => { if (o.status !== "awaiting_payment") return false; say(o, `A reminder: your job is waiting for payment of ${fmt(o.price)}. Work starts once it reaches us.`); logx(o, "Payment reminder sent"); })) toast("Reminder sent to the customer.");
        break;
      }
      case "confirmpay": {
        let amt = 0;
        const ok = mutate(v, o => {
          if (o.status !== "awaiting_payment") return false;
          amt = o.price - o.paid; o.paid = o.price; o.paySent = false; o.status = "paid";
          say(o, `Payment of ${fmt(amt)} received, thank you. I'm ordering parts and booking your technician${o.day ? ` for ${o.day}, ${o.time}` : ""}.`);
          logx(o, `Payment of ${fmt(amt)} confirmed`);
        });
        if (ok) toast(`${fmt(amt)} confirmed for ${v}.`);
        break;
      }
      case "advance": {
        const note = noteText(), hand = $("#handover");
        let to = "";
        const ok = mutate(v, o => {
          const m = MOVE[o.status]; if (!m) return false;
          if (o.status === "qc" && !QC.every(([k]) => o.qc[k])) { toast("Tick every quality check first."); return false; }
          if (o.status === "ready" && !(hand && hand.checked)) { toast("Confirm the car is with the customer first."); if (hand) hand.focus(); return false; }
          to = m.to; o.status = m.to;
          const msg = o.status === "ready" ? (o.pick ? `Your car passed quality check and is ready. I'll drop it off at ${o.addr}.` : "Your car passed quality check and is ready to collect from the workshop.") : m.msg;
          say(o, msg + (note ? ` ${note}` : "")); logx(o, STATUS[to] + (note ? `: ${note}` : ""));
        });
        if (ok) toast(`${v} moved to ${STATUS[to]}.`);
        break;
      }
      default: return;
    }
    render({ keep: !["login", "logout", "filter"].includes(a), keepDrafts: !["advance", "confirmpay", "login", "logout", "withdraw"].includes(a) });
  }

  /* ---------------- Photos: resize and re-encode (removes location data) ---------------- */
  function toJpeg(file) {
    return new Promise((res, rej) => {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error("type"));
      if (file.size > MAX_PHOTO) return rej(new Error("size"));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const k = Math.min(1, EDGE / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8)); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
      img.src = url;
    });
  }

  /* ---------------- Events ---------------- */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-a]"); if (!t || t.disabled) return;
    e.preventDefault(); act(t.dataset.a, t.dataset.v);
  });
  document.addEventListener("input", e => { if (e.target.id === "q") { P.q = e.target.value.slice(0, 80); render({ keep: true }); } });
  document.addEventListener("change", e => { if (e.target.id === "uimg") { const f = e.target.files[0], n = $("#uname"); if (n) n.textContent = f ? f.name : ""; } });
  document.addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, id = f.dataset.v;
    if (f.dataset.f === "send") {
      const i = $("#cm"), text = i.value.trim().slice(0, 500); if (!text) return;
      if (mutate(id, o => { say(o, text); })) { i.value = ""; render({ keep: true, focus: "#cm", keepDrafts: false }); }
    }
    if (f.dataset.f === "offer") {
      const price = Math.round(Number($("#oprice").value)), days = Math.round(Number($("#odays").value)), note = $("#onote").value.trim().slice(0, 400), phone = normPhone($("#ophone").value);
      if (!Number.isFinite(price) || price < 500 || price > 5e6) { toast(`Enter a price between ${fmt(500)} and ${fmt(5e6)}.`); $("#oprice").focus(); return; }
      if (!Number.isFinite(days) || days < 1 || days > 60) { toast("Enter between 1 and 60 days."); $("#odays").focus(); return; }
      if (note.length < 10) { toast("Say what your price includes."); $("#onote").focus(); return; }
      if (!phone) { toast("Use a Pakistani mobile number, like 0300 1234567."); $("#ophone").focus(); return; }
      setMyPhone(phone);
      let updated = false;
      if (mutate(id, o => { if (o.status !== "open") { toast("The customer has already chosen an offer."); return false; }
        const ex = myOffer(o); updated = !!ex;
        const offer = { id: ex ? ex.id : "OF-" + now().toString(36), pm: P.pm, price, days, phone, note, t: now() };
        o.offers = [...o.offers.filter(x => x.pm !== P.pm), offer];
        logx(o, `${updated ? "Offer updated" : "Offer"} from ${P.pm}: ${fmt(price)}`); }, { open: true })) {
        P.editOffer = false; render({ keep: true, keepDrafts: false }); toast(updated ? "Offer updated." : "Offer sent. The customer can see it now.");
      }
    }
    if (f.dataset.f === "back") {
      const reason = $("#reason").value.trim().slice(0, 200); if (reason.length < 3) { toast("Add a short reason."); return; }
      let to = "";
      if (mutate(id, o => { if (!BACKABLE.includes(o.status)) return false; to = FLOW[FLOW.indexOf(o.status) - 1];
        o.status = to; if (to === "in_progress" || to === "car_received") o.qc = { scope: false, clean: false, photos: false };
        say(o, `Update: your job has moved back to "${STATUS[to]}". ${reason}`); logx(o, `Moved back to ${STATUS[to]}: ${reason}`); })) { P.back = false; render({ keep: true, keepDrafts: false }); toast(`${id} moved back to ${STATUS[to]}.`); }
    }
    if (f.dataset.f === "update") {
      const file = $("#uimg").files[0], cap = $("#ucap").value.trim().slice(0, 200);
      if (!file && !cap) { toast("Choose a photo or write a caption."); return; }
      let p = "";
      if (file) { try { p = await toJpeg(file); } catch (x) { toast("Use a JPG, PNG or WebP photo under 15 MB."); return; } }
      const text = cap || "New photo from the workshop";
      if (mutate(id, o => { o.updates.push({ p, x: text, t: now() }); say(o, `Photo update: ${text}`); logx(o, "Photo update posted"); if (o.status === "qc" && p) o.qc.photos = true; })) { render({ keep: true, keepDrafts: false }); toast("Update posted. The customer can see it now."); }
    }
  });
  // Changes made in the customer app (another tab) show up here straight away.
  window.addEventListener("storage", e => { if (e.key === KEY && P.pm) render({ keep: true }); });
  window.addEventListener("resize", (() => { let w = wide(); return () => { if (wide() !== w) { w = wide(); render({ keep: true }); } }; })());
  window.addEventListener("popstate", () => { if (P.oid && !wide()) { P.oid = null; render(); } });

  try { localStorage.setItem("riderefine.role", "pm"); } catch (e) { /* storage blocked */ }
  render();
})();
