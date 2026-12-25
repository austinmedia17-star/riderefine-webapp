/* Sample requests and jobs shared by the customer app (app.js) and the project manager portal (pm.js).
   Used only when this device has no saved data yet. */
window.RR_SEED = function (t) {
  "use strict";
  const H = 36e5, D = 864e5, BIZ = "+923083234711";
  const base = o => Object.assign({ mine: false, services: [], photos: [], day: "", time: "", pick: false, addr: "", area: "", pay: "",
    pm: "", price: 0, paid: 0, paySent: false, qc: {}, offers: [], msgs: [], updates: [], log: [] }, o);
  return {
    n: 1045,
    orders: [
      base({ id: "JOB-1044", mine: true, type: "rep", services: ["AC and electrical"], title: "AC and electrical",
        desc: "AC on karne par thandi hawa sirf 10 minute aati hai, phir garam ho jati hai. Compressor se awaaz bhi aa rahi hai. Gas aur leakage check karni hai.",
        cust: { name: "Kamran Ali", phone: "+923001234567" }, car: { make: "Suzuki", model: "Swift", year: "2021", plate: "BTA-552" },
        area: "Gulistan-e-Jauhar", status: "open", created: t - 5 * H,
        offers: [
          { id: "OF-1", pm: "Hamza Ali", price: 8500, days: 1, phone: BIZ, note: "Gas refill, dye se leak test aur compressor check. Agar compressor kharab nikla to pehle aap se poochunga.", t: t - 3 * H },
          { id: "OF-2", pm: "Sana Raza", price: 7800, days: 1, phone: BIZ, note: "Gas, leak test aur cabin filter change. Same day delivery, pickup free agar Jauhar mein ho.", t: t - 2 * H }],
        log: [{ x: "Request posted", t: t - 5 * H }, { x: "Offer from Hamza Ali", t: t - 3 * H }, { x: "Offer from Sana Raza", t: t - 2 * H }] }),
      base({ id: "JOB-1042", mine: true, type: "mod", services: ["Detailing and coating", "Tinting"], title: "Detailing and coating + Tinting",
        desc: "Nayi gari hai, ceramic coating aur halki tint chahiye jo legal limit mein ho.",
        cust: { name: "Kamran Ali", phone: "+923001234567" }, car: { make: "Honda", model: "Civic", year: "2018", plate: "BKX-218" },
        area: "Gulistan-e-Jauhar", status: "in_progress", pm: "Hamza Ali", price: 30000, paid: 30000, pay: "Bank transfer", created: t - 4 * D,
        offers: [{ id: "OF-3", pm: "Hamza Ali", price: 30000, days: 3, phone: BIZ, note: "2-layer ceramic coating plus 35% tint, warranty card ke saath.", t: t - 4 * D + H }],
        msgs: [{ f: "pm", x: "Your Civic is on the coating bay. I'll send photos after the first layer.", t: t - H }],
        log: [{ x: "Request posted", t: t - 4 * D }, { x: "Offer from Hamza Ali accepted: PKR 30,000", t: t - 4 * D + 2 * H }, { x: "Payment of PKR 30,000 confirmed", t: t - 4 * D + 3 * H }, { x: "Car received", t: t - 2 * D }, { x: "Work in progress", t: t - D }] }),
      base({ id: "JOB-1043", type: "rep", services: ["Denting and painting"], title: "Denting and painting",
        desc: "Front bumper par dent hai aur left side se paint utar gaya hai. Original color match chahiye.",
        cust: { name: "Usman Tariq", phone: "+923451234567" }, car: { make: "Toyota", model: "Corolla", year: "2019", plate: "BFM-731" },
        area: "DHA Phase 6", status: "open", pick: true, addr: "Khayaban-e-Ittehad, DHA Phase 6", created: t - 90 * 6e4,
        log: [{ x: "Request posted", t: t - 90 * 6e4 }] }),
      base({ id: "JOB-1041", type: "other", title: "Dashboard rattle and dash cam",
        desc: "Bumps par dashboard se khat khat ki awaaz aati hai. Saath mein front dash cam lagwana hai jo battery drain na kare.",
        cust: { name: "Ayesha Siddiqui", phone: "+923211234567" }, car: { make: "Toyota", model: "Corolla", year: "2016", plate: "AJR-552" },
        area: "Gulshan-e-Iqbal", status: "open", created: t - D,
        offers: [{ id: "OF-4", pm: "Sana Raza", price: 16500, days: 2, phone: BIZ, note: "Dashboard trim foam pads ke saath dobara fit, dash cam hardwire kit aur low-voltage cutoff ke saath.", t: t - 20 * H }],
        log: [{ x: "Request posted", t: t - D }, { x: "Offer from Sana Raza", t: t - 20 * H }] }),
      base({ id: "JOB-1040", type: "rep", services: ["Brakes and suspension"], title: "Brakes and suspension",
        desc: "Slow speed par brake lagane se cheekh ki awaaz aati hai.",
        cust: { name: "Bilal Hussain", phone: "+923331234567" }, car: { make: "Suzuki", model: "Cultus", year: "2019", plate: "LEA-904" },
        area: "Clifton", status: "qc", pm: "Hamza Ali", price: 9500, paid: 9500, pay: "Card", created: t - 5 * D,
        offers: [{ id: "OF-5", pm: "Hamza Ali", price: 9500, days: 2, phone: BIZ, note: "Front pads aur discs, road test ke saath.", t: t - 5 * D + H }],
        msgs: [{ f: "pm", x: "New pads and discs fitted. Doing the road test now.", t: t - 2 * H }],
        log: [{ x: "Request posted", t: t - 5 * D }, { x: "Offer from Hamza Ali accepted: PKR 9,500", t: t - 5 * D + 2 * H }, { x: "Payment of PKR 9,500 confirmed", t: t - 5 * D + 3 * H }, { x: "Car received", t: t - 3 * D }, { x: "Work in progress", t: t - 2 * D }, { x: "Quality check", t: t - 3 * H }] }),
      base({ id: "JOB-1039", type: "mod", services: ["Tinting"], title: "Tinting",
        desc: "Sab sheeshon par tint chahiye, legal limit mein.",
        cust: { name: "Sara Ahmed", phone: "+923121234567" }, car: { make: "Kia", model: "Sportage", year: "2022", plate: "BRS-402" },
        area: "Clifton", status: "awaiting_payment", pm: "Sana Raza", price: 13000, pay: "Bank transfer", paySent: true, created: t - D,
        offers: [{ id: "OF-6", pm: "Sana Raza", price: 13000, days: 1, phone: BIZ, note: "Imported film, 3 saal warranty.", t: t - 20 * H }],
        msgs: [{ f: "me", x: "I've paid PKR 13,000 by Bank transfer.", t: t - 2 * H }],
        log: [{ x: "Request posted", t: t - D }, { x: "Offer from Sana Raza accepted: PKR 13,000", t: t - 6 * H }, { x: "Customer reported payment", t: t - 2 * H }] })
    ]
  };
};
