const express = require("express");
const pool = require("../db");
const { requireAuth, requireWorker } = require("../middleware/auth");
const { isWithinGeofence } = require("../utils/geo");

const router = express.Router();
router.use(requireAuth, requireWorker);

// قائمة المشاريع النشطة (يختار منها العامل وقت الحضور)
router.get("/projects", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name FROM projects WHERE status = 'active' ORDER BY name"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// هل العامل مسجل حضور دلوقتي (مفيش check_out)؟
router.get("/attendance/current", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.*, p.name AS project_name FROM attendance a
       JOIN projects p ON p.id = a.project_id
       WHERE a.worker_id = $1 AND a.check_out_time IS NULL
       ORDER BY a.check_in_time DESC LIMIT 1`,
      [req.user.id]
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// تسجيل حضور
router.post("/attendance/check-in", async (req, res) => {
  const { project_id, work_type, lat, lng } = req.body;
  if (!project_id || !work_type || lat == null || lng == null) {
    return res.status(400).json({ error: "البيانات ناقصة" });
  }
  if (!["تصنيع", "تركيب"].includes(work_type)) {
    return res.status(400).json({ error: "نوع الشغل لازم يكون تصنيع أو تركيب" });
  }

  try {
    // امنع تسجيل حضور جديد لو فيه حضور مفتوح أصلاً
    const open = await pool.query(
      "SELECT id FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL",
      [req.user.id]
    );
    if (open.rows.length > 0) {
      return res.status(400).json({ error: "أنت مسجل حضور بالفعل، سجل انصراف الأول" });
    }

    const project = await pool.query("SELECT * FROM projects WHERE id = $1", [project_id]);
    if (project.rows.length === 0) {
      return res.status(404).json({ error: "المشروع غير موجود" });
    }
    const p = project.rows[0];
    const { inRange, distance } = isWithinGeofence(
      lat,
      lng,
      p.location_lat,
      p.location_lng,
      p.geofence_radius_m
    );

    const result = await pool.query(
      `INSERT INTO attendance
        (worker_id, project_id, work_type, check_in_time, check_in_lat, check_in_lng, check_in_in_range, check_in_distance_m)
       VALUES ($1, $2, $3, now(), $4, $5, $6, $7)
       RETURNING *`,
      [req.user.id, project_id, work_type, lat, lng, inRange, distance]
    );

    res.json({
      attendance: result.rows[0],
      in_range: inRange,
      distance_m: distance,
      warning: inRange ? null : "تنبيه: موقعك بعيد عن موقع المشروع، تم تسجيل الحضور وسيظهر للإدارة",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// تسجيل انصراف + حساب الساعات والأوفر تايم
router.post("/attendance/check-out", async (req, res) => {
  const { lat, lng } = req.body;
  if (lat == null || lng == null) {
    return res.status(400).json({ error: "البيانات ناقصة" });
  }

  try {
    const open = await pool.query(
      "SELECT * FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL ORDER BY check_in_time DESC LIMIT 1",
      [req.user.id]
    );
    if (open.rows.length === 0) {
      return res.status(400).json({ error: "مفيش تسجيل حضور مفتوح أصلاً" });
    }
    const att = open.rows[0];

    const worker = await pool.query("SELECT * FROM workers WHERE id = $1", [req.user.id]);
    const w = worker.rows[0];

    const project = await pool.query("SELECT * FROM projects WHERE id = $1", [att.project_id]);
    const p = project.rows[0];
    const { inRange, distance } = isWithinGeofence(
      lat,
      lng,
      p.location_lat,
      p.location_lng,
      p.geofence_radius_m
    );

    const checkOutTime = new Date();
    const checkInTime = new Date(att.check_in_time);
    const totalHours = (checkOutTime - checkInTime) / (1000 * 60 * 60);

    const dailyLimit = Number(w.daily_work_hours);
    const regularHours = Math.min(totalHours, dailyLimit);
    const overtimeHours = Math.max(totalHours - dailyLimit, 0);

    const result = await pool.query(
      `UPDATE attendance SET
        check_out_time = $1, check_out_lat = $2, check_out_lng = $3, check_out_in_range = $4,
        regular_hours = $5, overtime_hours = $6
       WHERE id = $7 RETURNING *`,
      [
        checkOutTime,
        lat,
        lng,
        inRange,
        regularHours.toFixed(2),
        overtimeHours.toFixed(2),
        att.id,
      ]
    );

    res.json({ attendance: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// تقرير إنجاز يومي
router.post("/reports", async (req, res) => {
  const { project_id, content } = req.body;
  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: "اكتب محتوى التقرير" });
  }
  try {
    const result = await pool.query(
      `INSERT INTO daily_reports (worker_id, project_id, content) VALUES ($1, $2, $3) RETURNING *`,
      [req.user.id, project_id || null, content.trim()]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// طلب (إجازة / سلفة / مشكلة / أخرى)
router.post("/requests", async (req, res) => {
  const { type, description } = req.body;
  const validTypes = ["إجازة", "سلفة", "مشكلة", "أخرى"];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: "نوع الطلب غير صحيح" });
  }
  try {
    const result = await pool.query(
      `INSERT INTO requests (worker_id, type, description) VALUES ($1, $2, $3) RETURNING *`,
      [req.user.id, type, description || null]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// سجل حضور العامل نفسه (آخر 30 يوم)
router.get("/attendance/history", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.*, p.name AS project_name FROM attendance a
       JOIN projects p ON p.id = a.project_id
       WHERE a.worker_id = $1 AND a.check_in_time > now() - interval '30 days'
       ORDER BY a.check_in_time DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

module.exports = router;
