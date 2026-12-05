// الملف ده مخصص للتشغيل على VPS أو على جهازك محليًا (مش لازم على Vercel)
require("dotenv").config();
const path = require("path");
const express = require("express");
const app = require("./app");

// يخدم ملفات الواجهة الأمامية (frontend) مباشرة - مطلوب بس على VPS/local
app.use(express.static(path.join(__dirname, "../../public")));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`السيرفر شغال على المنفذ ${PORT}`);
});
