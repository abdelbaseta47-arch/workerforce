const { Pool } = require("pg");
require("dotenv").config();

// على Vercel (بيئة serverless) كل طلب ممكن ياخد اتصال جديد، فبنقلل الحد الأقصى
// للاتصالات المتزامنة عشان منستنفدش اتصالات قاعدة البيانات (خصوصًا مع Supabase المجاني)
const isServerless = !!process.env.VERCEL;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: isServerless ? 1 : 10,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes("supabase")
    ? { rejectUnauthorized: false }
    : false,
});

pool.on("error", (err) => {
  console.error("خطأ غير متوقع في اتصال قاعدة البيانات", err);
});

module.exports = pool;
