let allProjects = [];

function showScreen() {
  const token = localStorage.getItem("token");
  document.getElementById("login-screen").classList.toggle("hidden", !!token);
  document.getElementById("main-screen").classList.toggle("hidden", !token);
  if (token) init();
}

async function login() {
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const errorEl = document.getElementById("login-error");
  errorEl.classList.add("hidden");
  try {
    const data = await apiFetch("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    localStorage.setItem("token", data.token);
    showScreen();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove("hidden");
  }
}

function logout() {
  localStorage.removeItem("token");
  showScreen();
}

function init() {
  setupTabs();
}

function setupTabs() {
  const btns = document.querySelectorAll(".tab-btn");
  btns.forEach((btn) => {
    btn.onclick = () => {
      btns.forEach((b) => b.classList.remove("bg-white", "shadow-sm"));
      btn.classList.add("bg-white", "shadow-sm");
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
      document.getElementById("tab-" + btn.dataset.tab).classList.remove("hidden");
      loadTab(btn.dataset.tab);
    };
  });
  btns[0].click();
}

async function loadTab(tab) {
  if (tab === "live") return loadLive();
  if (tab === "reports") return loadReports();
  if (tab === "requests") return loadRequests();
  if (tab === "workers") return loadWorkers();
  if (tab === "projects") return loadProjects();
}

function table(headers, rows) {
  const head = "<tr>" + headers.map((h) => `<th>${h}</th>`).join("") + "</tr>";
  const body = rows.map((r) => "<tr>" + r.map((c) => `<td>${c}</td>`).join("") + "</tr>").join("");
  return `<table>${head}${body}</table>`;
}

async function loadLive() {
  const el = document.getElementById("tab-live");
  el.innerHTML = "جاري التحميل...";
  const rows = await apiFetch("/admin/attendance/live");
  if (rows.length === 0) {
    el.innerHTML = `<p class="text-slate-400 text-sm">مفيش عمال مسجلين حضور دلوقتي</p>`;
    return;
  }
  el.innerHTML = table(
    ["العامل", "المشروع", "نوع الشغل", "وقت الحضور", "داخل النطاق؟"],
    rows.map((r) => [
      r.worker_name,
      r.project_name,
      r.work_type,
      new Date(r.check_in_time).toLocaleString("ar-EG"),
      r.check_in_in_range ? '<span class="text-emerald-600">نعم</span>' : '<span class="text-red-600">لا</span>',
    ])
  );
}

async function loadReports() {
  const el = document.getElementById("tab-reports");
  el.innerHTML = "جاري التحميل...";
  const rows = await apiFetch("/admin/reports");
  if (rows.length === 0) {
    el.innerHTML = `<p class="text-slate-400 text-sm">مفيش تقارير لسه</p>`;
    return;
  }
  el.innerHTML = table(
    ["العامل", "المشروع", "التاريخ", "التقرير"],
    rows.map((r) => [r.worker_name, r.project_name || "-", new Date(r.report_date).toLocaleDateString("ar-EG"), r.content])
  );
}

async function loadRequests() {
  const el = document.getElementById("tab-requests");
  el.innerHTML = "جاري التحميل...";
  const rows = await apiFetch("/admin/requests");
  if (rows.length === 0) {
    el.innerHTML = `<p class="text-slate-400 text-sm">مفيش طلبات لسه</p>`;
    return;
  }
  el.innerHTML = table(
    ["العامل", "النوع", "التفاصيل", "الحالة", "إجراء"],
    rows.map((r) => [
      r.worker_name,
      r.type,
      r.description || "-",
      statusLabel(r.status),
      r.status === "pending"
        ? `<button onclick="decideRequest(${r.id}, 'approved')" class="text-emerald-600 font-bold ml-2">موافقة</button>
           <button onclick="decideRequest(${r.id}, 'rejected')" class="text-red-600 font-bold">رفض</button>`
        : "-",
    ])
  );
}

function statusLabel(s) {
  if (s === "pending") return '<span class="text-amber-600">قيد الانتظار</span>';
  if (s === "approved") return '<span class="text-emerald-600">تمت الموافقة</span>';
  return '<span class="text-red-600">مرفوض</span>';
}

async function decideRequest(id, status) {
  await apiFetch(`/admin/requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
  loadRequests();
}

async function loadWorkers() {
  const el = document.getElementById("workers-list");
  el.innerHTML = "جاري التحميل...";
  const rows = await apiFetch("/admin/workers");
  el.innerHTML = table(
    ["الاسم", "اسم المستخدم", "أجر الساعة", "معامل الأوفر تايم", "ساعات اليوم", "فعّال؟"],
    rows.map((r) => [
      r.full_name,
      r.username,
      r.hourly_wage,
      r.overtime_multiplier,
      r.daily_work_hours,
      r.active ? "نعم" : "لا",
    ])
  );
}

async function addWorker() {
  const msgEl = document.getElementById("worker-msg");
  try {
    await apiFetch("/admin/workers", {
      method: "POST",
      body: JSON.stringify({
        username: document.getElementById("w-username").value.trim(),
        password: document.getElementById("w-password").value,
        full_name: document.getElementById("w-fullname").value.trim(),
        hourly_wage: Number(document.getElementById("w-wage").value),
        overtime_multiplier: Number(document.getElementById("w-ot").value) || 1.5,
        daily_work_hours: Number(document.getElementById("w-hours").value) || 8,
      }),
    });
    msgEl.textContent = "تم إضافة العامل بنجاح";
    msgEl.className = "text-sm mt-2 text-emerald-600";
    ["w-username", "w-password", "w-fullname", "w-wage", "w-ot", "w-hours"].forEach(
      (id) => (document.getElementById(id).value = "")
    );
    loadWorkers();
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

async function loadProjects() {
  const el = document.getElementById("projects-list");
  el.innerHTML = "جاري التحميل...";
  const rows = await apiFetch("/admin/projects");
  allProjects = rows;
  el.innerHTML = table(
    ["اسم المشروع", "نطاق الحضور (متر)", "الحالة"],
    rows.map((r) => [r.name, r.geofence_radius_m, r.status])
  );
}

async function addProject() {
  const msgEl = document.getElementById("project-msg");
  try {
    await apiFetch("/admin/projects", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("p-name").value.trim(),
        location_lat: Number(document.getElementById("p-lat").value),
        location_lng: Number(document.getElementById("p-lng").value),
        geofence_radius_m: Number(document.getElementById("p-radius").value) || 150,
      }),
    });
    msgEl.textContent = "تم إضافة المشروع بنجاح";
    msgEl.className = "text-sm mt-2 text-emerald-600";
    ["p-name", "p-radius", "p-lat", "p-lng"].forEach((id) => (document.getElementById(id).value = ""));
    loadProjects();
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

async function loadCostReport() {
  const month = document.getElementById("cost-month").value; // YYYY-MM
  const el = document.getElementById("cost-list");
  if (!month) {
    el.innerHTML = `<p class="text-slate-400 text-sm">اختار الشهر الأول</p>`;
    return;
  }
  el.innerHTML = "جاري التحميل...";
  const data = await apiFetch(`/admin/cost-report?month=${month}`);
  if (data.details.length === 0) {
    el.innerHTML = `<p class="text-slate-400 text-sm">مفيش بيانات للشهر ده</p>`;
    return;
  }
  const detailsTable = table(
    ["المشروع", "نوع الشغل", "العامل", "ساعات عادية", "ساعات أوفر تايم", "تكلفة عادية", "تكلفة أوفر تايم", "الإجمالي"],
    data.details.map((r) => [
      r.project_name,
      r.work_type,
      r.worker_name,
      r.total_regular_hours,
      r.total_overtime_hours,
      r.regular_cost,
      r.overtime_cost,
      `<b>${r.total_cost}</b>`,
    ])
  );
  const totalsTable = table(
    ["المشروع", "إجمالي التكلفة"],
    data.totals.map((t) => [t.project_name, `<b>${t.total.toFixed(2)}</b>`])
  );
  el.innerHTML = `
    <h3 class="font-bold text-slate-700 mb-3">الإجمالي لكل مشروع</h3>
    ${totalsTable}
    <h3 class="font-bold text-slate-700 mt-6 mb-3">التفاصيل</h3>
    ${detailsTable}
  `;
}

showScreen();
