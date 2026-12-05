const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");

const router = express.Router();

// إنشاء أول حساب أدمن - مرة واحدة بس، عن طريق صفحة setup.html
// محمي بكلمة سر سرية (SETUP_SECRET) تحطها انت في متغيرات البيئة
router.post("/seed-admin", async (req, res) => {
  const { secret, username, password, full_name } = req.body;

  if (!process.env.SETUP_SECRET) {
    return res.status(500).json({ error: "لازم تحدد SETUP_SECRET في إعدادات المشروع الأول" });
  }
  if (secret !== process.env.SETUP_SECRET) {
    return res.status(403).json({ error: "كلمة السر السرية غلط" });
  }
  if (!username || !password || !full_name) {
    return res.status(400).json({ error: "البيانات ناقصة" });
  }

  try {
    const existing = await pool.query("SELECT id FROM admins WHERE username = $1", [username]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "في حساب بالاسم ده موجود بالفعل" });
    }
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      "INSERT INTO admins (username, password_hash, full_name) VALUES ($1, $2, $3)",
      [username, hash, full_name]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ، تأكد إن قاعدة البيانات متوصلة صح (DATABASE_URL)" });
  }
});

module.exports = router;
