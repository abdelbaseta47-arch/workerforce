const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db");

const router = express.Router();

// تسجيل دخول العامل
router.post("/worker/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "من فضلك اكتب اسم المستخدم وكلمة المرور" });
  }

  try {
    const result = await pool.query(
      "SELECT * FROM workers WHERE username = $1 AND active = true",
      [username]
    );
    const worker = result.rows[0];
    if (!worker) {
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    }

    const valid = await bcrypt.compare(password, worker.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    }

    const token = jwt.sign(
      { id: worker.id, role: "worker", username: worker.username },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      token,
      worker: { id: worker.id, full_name: worker.full_name, username: worker.username },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// تسجيل دخول الأدمن
router.post("/admin/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "من فضلك اكتب اسم المستخدم وكلمة المرور" });
  }

  try {
    const result = await pool.query("SELECT * FROM admins WHERE username = $1", [username]);
    const admin = result.rows[0];
    if (!admin) {
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    }

    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    }

    const token = jwt.sign(
      { id: admin.id, role: "admin", username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({ token, admin: { id: admin.id, full_name: admin.full_name, username: admin.username } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

module.exports = router;
