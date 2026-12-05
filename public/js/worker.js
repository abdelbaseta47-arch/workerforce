let projects = [];
let currentAttendance = null;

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
    const data = await apiFetch("/auth/worker/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    localStorage.setItem("token", data.token);
    localStorage.setItem("worker_name", data.worker.full_name);
    showScreen();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove("hidden");
  }
}

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("worker_name");
  showScreen();
}

async function init() {
  document.getElementById("worker-name").textContent = localStorage.getItem("worker_name") || "";
  setupTabs();
  await loadProjects();
  await refreshStatus();
}

function setupTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("bg-white", "shadow-sm"));
      btn.classList.add("bg-white", "shadow-sm");
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
      document.getElementById("tab-" + btn.dataset.tab).classList.remove("hidden");
    };
  });
  document.querySelector(".tab-btn").click();
}

async function loadProjects() {
  try {
    projects = await apiFetch("/worker/projects");
  } catch (err) {
    projects = [];
  }
}

async function refreshStatus() {
  try {
    currentAttendance = await apiFetch("/worker/attendance/current");
  } catch (err) {
    currentAttendance = null;
  }
  renderStatusCard();
  renderAttendanceTab();
}

function renderStatusCard() {
  const el = document.getElementById("status-card");
  if (currentAttendance) {
    el.innerHTML = `
      <p class="text-sm text-slate-500 mb-1">أنت الآن في العمل</p>
      <p class="font-bold text-slate-800 mb-1">${currentAttendance.project_name}</p>
      <p class="text-sm text-slate-500">نوع الشغل: ${currentAttendance.work_type}</p>
      <p class="text-sm text-slate-500">من: ${new Date(currentAttendance.check_in_time).toLocaleTimeString("ar-EG")}</p>
    `;
  } else {
    el.innerHTML = `<p class="text-sm text-slate-500">أنت مش مسجل حضور دلوقتي</p>`;
  }
}

function renderAttendanceTab() {
  const el = document.getElementById("tab-attendance");

  if (currentAttendance) {
    el.innerHTML = `
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
        <button id="checkout-btn" class="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition">
          تسجيل انصراف
        </button>
        <p id="action-msg" class="text-sm mt-2"></p>
      </div>
    `;
    document.getElementById("checkout-btn").onclick = checkOut;
  } else {
    const options = projects.map((p) => `<option value="${p.id}">${p.name}</option>`).join("");
    el.innerHTML = `
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
        <label class="block text-sm font-bold text-slate-700 mb-2">المشروع</label>
        <select id="checkin-project" class="w-full border border-slate-300 rounded-xl p-3 mb-3 text-right">${options}</select>
        <label class="block text-sm font-bold text-slate-700 mb-2">نوع الشغل</label>
        <select id="checkin-worktype" class="w-full border border-slate-300 rounded-xl p-3 mb-3 text-right">
          <option value="تصنيع">تصنيع</option>
          <option value="تركيب">تركيب</option>
        </select>
        <button id="checkin-btn" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition">
          تسجيل حضور
        </button>
        <p id="action-msg" class="text-sm mt-2"></p>
      </div>
    `;
    document.getElementById("checkin-btn").onclick = checkIn;
  }
}

async function checkIn() {
  const msgEl = document.getElementById("action-msg");
  msgEl.textContent = "جاري تحديد موقعك...";
  msgEl.className = "text-sm mt-2 text-slate-500";
  try {
    const { lat, lng } = await getLocation();
    const project_id = document.getElementById("checkin-project").value;
    const work_type = document.getElementById("checkin-worktype").value;
    const result = await apiFetch("/worker/attendance/check-in", {
      method: "POST",
      body: JSON.stringify({ project_id, work_type, lat, lng }),
    });
    msgEl.textContent = result.warning || "تم تسجيل الحضور بنجاح";
    msgEl.className = "text-sm mt-2 " + (result.warning ? "text-amber-600" : "text-emerald-600");
    await refreshStatus();
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

async function checkOut() {
  const msgEl = document.getElementById("action-msg");
  msgEl.textContent = "جاري تحديد موقعك...";
  msgEl.className = "text-sm mt-2 text-slate-500";
  try {
    const { lat, lng } = await getLocation();
    await apiFetch("/worker/attendance/check-out", {
      method: "POST",
      body: JSON.stringify({ lat, lng }),
    });
    msgEl.textContent = "تم تسجيل الانصراف بنجاح";
    msgEl.className = "text-sm mt-2 text-emerald-600";
    await refreshStatus();
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

async function submitReport() {
  const content = document.getElementById("report-content").value.trim();
  const msgEl = document.getElementById("report-msg");
  const project_id = currentAttendance ? currentAttendance.project_id : null;
  try {
    await apiFetch("/worker/reports", {
      method: "POST",
      body: JSON.stringify({ project_id, content }),
    });
    document.getElementById("report-content").value = "";
    msgEl.textContent = "تم إرسال التقرير بنجاح";
    msgEl.className = "text-sm mt-2 text-emerald-600";
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

async function submitRequest() {
  const type = document.getElementById("request-type").value;
  const description = document.getElementById("request-content").value.trim();
  const msgEl = document.getElementById("request-msg");
  try {
    await apiFetch("/worker/requests", {
      method: "POST",
      body: JSON.stringify({ type, description }),
    });
    document.getElementById("request-content").value = "";
    msgEl.textContent = "تم إرسال الطلب بنجاح";
    msgEl.className = "text-sm mt-2 text-emerald-600";
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = "text-sm mt-2 text-red-600";
  }
}

showScreen();
