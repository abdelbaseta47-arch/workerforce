// عدّل السطر ده لعنوان السيرفر بتاعك بعد ما تنزله (مثال: https://tracker.yourdomain.com)
const API_BASE = window.location.origin + "/api";

async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers["Authorization"] = "Bearer " + token;

  const res = await fetch(API_BASE + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "حصل خطأ غير متوقع");
  }
  return data;
}

function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("المتصفح ده مش بيدعم تحديد الموقع"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error("لازم تسمح للتطبيق بالوصول لموقعك عشان تسجل الحضور")),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}
