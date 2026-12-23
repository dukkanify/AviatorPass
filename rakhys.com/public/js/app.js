const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function riyal() {
  return `<svg class="riyal" viewBox="0 0 1124.14 1256.39" aria-hidden="true"><path d="M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z"></path><path d="M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z"></path></svg>`;
}
function money(n) {
  return Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const lang = document.documentElement.lang === "en" ? "en" : "ar";
const L =
  lang === "en"
    ? {
        from: "From",
        stores: "stores",
        compare: "Compare",
        empty: "No products in this local snapshot match the filters.",
        showing: (a, b, n) => `Showing ${a}–${b} of ${n} results`,
        sent: "Saved on this device only. This clone does not send anything to Rakhys.",
        rashid: "This is a local preview. Rashed is not connected.",
        login: "Sign in",
      }
    : {
        from: "من",
        stores: "متجر",
        compare: "قارن",
        empty: "لا توجد منتجات مطابقة في هذه النسخة المحلية.",
        showing: (a, b, n) => `عرض ${a} إلى ${b} من ${n} نتيجة`,
        sent: "حُفظ محليًا فقط. هذه النسخة لا ترسل البيانات إلى راخص.",
        rashid: "هذه معاينة محلية. راشد غير متصل بالخدمة.",
        login: "تسجيل الدخول",
      };

function initSlides() {
  const root = $(".slides");
  if (!root) return;
  const slides = $$("a", root);
  if (!slides.length) return;
  let i = 0;
  const show = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, idx) => s.classList.toggle("on", idx === i));
  };
  show(0);
  $(".slide-btn.next")?.addEventListener("click", () => show(i + 1));
  $(".slide-btn.prev")?.addEventListener("click", () => show(i - 1));
}

function initCats() {
  const btn = $(".catbtn");
  const menu = $("#cat-menu");
  if (!btn || !menu) return;
  btn.addEventListener("click", () => menu.classList.toggle("open"));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) && e.target !== btn) menu.classList.remove("open");
  });
}

function initFaq() {
  $$(".acc").forEach((item) => {
    $("button", item)?.addEventListener("click", () => item.classList.toggle("open"));
  });
}

function initForms() {
  $$("form[data-local]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const note = form.querySelector(".note") || form.parentElement.querySelector(".note");
      if (note) {
        note.textContent = L.sent;
        note.classList.add("show");
      }
      form.reset();
    });
  });
}

function initLogin() {
  const modal = $("#login-modal");
  if (!modal) return;
  $$("[data-login]").forEach((el) =>
    el.addEventListener("click", () => modal.classList.add("open")),
  );
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) modal.classList.remove("open");
  });
  $("#login-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const note = $("#login-note");
    note.textContent = L.sent;
    note.classList.add("show");
  });
}

function initRashid() {
  const box = $(".rashid");
  if (!box) return;
  const close = $("[data-rashid-close]", box);
  const avatar = $(".rashid-avatar", box);
  const fab = $(".fab", box);
  const panel = $(".rashid-panel", box);
  close?.addEventListener("click", () => box.classList.add("closed"));
  const open = () => {
    box.classList.remove("closed");
    panel?.classList.add("open");
  };
  avatar?.addEventListener("click", open);
  fab?.addEventListener("click", open);
  $("form", box)?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("input", e.target);
    const log = $(".rashid-log", box);
    const text = input.value.trim();
    if (!text) return;
    log.insertAdjacentHTML(
      "beforeend",
      `<p><b>${lang === "en" ? "You" : "أنت"}:</b> ${escapeHtml(text)}</p><p><b>${lang === "en" ? "Rashed" : "راشد"}:</b> ${L.rashid}</p>`,
    );
    input.value = "";
    log.scrollTop = log.scrollHeight;
  });
}

function escapeHtml(s) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function cardHTML(p) {
  const name = lang === "en" ? p.en : p.ar;
  const href = `/${lang}/products/${p.slug}/`;
  const price =
    p.price != null ? `<div class="price">${riyal()}<span>${money(p.price)}</span></div>` : "";
  const was = p.was != null ? `<div class="was">${riyal()}<span>${money(p.was)}</span></div>` : "";
  const badge = p.discount ? `<span class="badge">${p.discount}%</span>` : "";
  const store = lang === "en" ? p.storeEn : p.storeAr;
  return `<a class="pcard" href="${href}">
    <div class="shot" style="background-image:url('${p.image}')">${badge}</div>
    <div class="meta">
      <div class="storeline"><img src="${p.badge}" alt="${escapeHtml(store)}"><span>${L.from} ${p.stores} ${L.stores}</span></div>
      <h3>${escapeHtml(name)}</h3>
      ${price}${was}
      <label class="compare" onclick="event.preventDefault();event.stopPropagation()"><input type="checkbox"> ${L.compare}</label>
    </div>
  </a>`;
}

async function initProducts() {
  const grid = $("#product-grid");
  if (!grid) return;
  const res = await fetch("/js/catalog.json");
  const catalog = await res.json();
  const params = new URLSearchParams(location.search);
  const q = (params.get("q") || "").trim().toLowerCase();
  const category = params.get("category") || "";
  const sub = params.get("subcategory") || "";
  const store = params.get("store") || "";
  const brand = params.get("brand") || "";
  const sort = params.get("sort") || "";
  const sortEl = $("#sort");
  if (sortEl && sort) sortEl.value = sort;
  const min = Number(params.get("min") || $("#min")?.value || 0);
  const max = Number(params.get("max") || $("#max")?.value || 0);

  let items = catalog.filter((p) => {
    const name = `${p.ar} ${p.en}`.toLowerCase();
    if (q && !name.includes(q) && !p.slug.includes(q)) return false;
    if (category && p.categoryAr !== category && p.categoryEn !== category) return false;
    if (sub && p.subAr !== sub && p.subEn !== sub) return false;
    if (store && p.storeAr !== store && p.storeEn !== store) return false;
    if (brand && p.brandAr !== brand && p.brandEn !== brand) return false;
    if (min && (p.price == null || p.price < min)) return false;
    if (max && (p.price == null || p.price > max)) return false;
    return true;
  });

  const sortKey = sort || $("#sort")?.value || "relevance";
  if (sortKey.includes("discount") || sortKey === "saving") {
    items.sort((a, b) => (b.discount || 0) - (a.discount || 0));
  } else if (sortKey === "price-asc" || sortKey.includes("lowest")) {
    items.sort((a, b) => (a.price ?? 1e12) - (b.price ?? 1e12));
  } else if (sortKey === "price-desc" || sortKey.includes("highest")) {
    items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  }

  const pageSize = 15;
  const page = Math.max(1, Number(params.get("page") || 1));
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const slice = items.slice((page - 1) * pageSize, page * pageSize);
  grid.innerHTML = slice.length ? slice.map(cardHTML).join("") : `<p class="empty">${L.empty}</p>`;
  const info = $("#result-info");
  if (info) {
    const a = slice.length ? (page - 1) * pageSize + 1 : 0;
    const b = (page - 1) * pageSize + slice.length;
    info.textContent = L.showing(a, b, items.length);
  }
  const pager = $("#pager");
  if (pager) {
    pager.innerHTML = "";
    for (let n = 1; n <= pages; n++) {
      const btn = document.createElement("button");
      btn.textContent = String(n);
      if (n === page) btn.className = "on";
      btn.addEventListener("click", () => {
        const next = new URLSearchParams(location.search);
        next.set("page", String(n));
        location.search = next.toString();
      });
      pager.appendChild(btn);
    }
  }

  $("#apply-price")?.addEventListener("click", () => {
    const next = new URLSearchParams(location.search);
    const lo = $("#min").value;
    const hi = $("#max").value;
    if (lo) next.set("min", lo);
    else next.delete("min");
    if (hi) next.set("max", hi);
    else next.delete("max");
    next.delete("page");
    location.search = next.toString();
  });
  $("#sort")?.addEventListener("change", (e) => {
    const next = new URLSearchParams(location.search);
    next.set("sort", e.target.value);
    next.delete("page");
    location.search = next.toString();
  });
  $("#clear-filters")?.addEventListener("click", () => {
    location.href = location.pathname;
  });
  $$("[data-filter]").forEach((input) => {
    const key = input.dataset.filter;
    const val = input.value;
    if (
      (key === "category" && val === category) ||
      (key === "subcategory" && val === sub) ||
      (key === "store" && val === store)
    ) {
      input.checked = true;
    }
    input.addEventListener("change", () => {
      const next = new URLSearchParams(location.search);
      if (input.checked) next.set(key, val);
      else next.delete(key);
      next.delete("page");
      location.search = next.toString();
    });
  });
}

function initGallery() {
  const hero = $("#heroimg");
  if (!hero) return;
  $$(".thumbs img").forEach((img) => {
    img.addEventListener("click", () => {
      hero.src = img.src;
    });
  });
}

initSlides();
initCats();
initFaq();
initForms();
initLogin();
initRashid();
initProducts();
initGallery();
