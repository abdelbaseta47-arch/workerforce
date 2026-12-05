const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth, requireAdmin);

// ---------- إدارة العمال ----------

router.get("/workers", async (req, res) => {
  const result = await pool.query(
    "SELECT id, username, full_name, hourly_wage, overtime_multiplier, daily_work_hours, active FROM workers ORDER BY full_name"
  );
  res.json(result.rows);
});

router.post("/workers", async (req, res) => {
  const { username, password, full_name, hourly_wage, overtime_multiplier, daily_work_hours } = req.body;
  if (!username || !password || !full_name || hourly_wage == null) {
    return res.status(400).json({ error: "البيانات ناقصة (اسم مستخدم، كلمة مرور، اسم، أجر الساعة)" });
  }
  try {
    const exists = await pool.query("SELECT id FROM workers WHERE username = $1", [username]);
    if (exists.rows.length > 0) {
      return res.status(400).json({ error: "اسم المستخدم ده مستخدم قبل كده" });
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO workers (username, password_hash, full_name, hourly_wage, overtime_multiplier, daily_work_hours)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, username, full_name, hourly_wage, overtime_multiplier, daily_work_hours, active`,
      [username, hash, full_name, hourly_wage, overtime_multiplier || 1.5, daily_work_hours || 8]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

router.patch("/workers/:id", async (req, res) => {
  const { full_name, hourly_wage, overtime_multiplier, daily_work_hours, active, password } = req.body;
  try {
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await pool.query("UPDATE workers SET password_hash = $1 WHERE id = $2", [hash, req.params.id]);
    }
    const result = await pool.query(
      `UPDATE workers SET
        full_name = COALESCE($1, full_name),
        hourly_wage = COALESCE($2, hourly_wage),
        overtime_multiplier = COALESCE($3, overtime_multiplier),
        daily_work_hours = COALESCE($4, daily_work_hours),
        active = COALESCE($5, active)
       WHERE id = $6
       RETURNING id, username, full_name, hourly_wage, overtime_multiplier, daily_work_hours, active`,
      [full_name, hourly_wage, overtime_multiplier, daily_work_hours, active, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "حصل خطأ في السيرفر" });
  }
});

// ---------- إدارة المشاريع ----------

router.get("/projects", async (req, res) => {
  const result = await pool.query("SELECT * FROM projects ORDER BY created_at DESC");
  res.json(result.rows);
});

router.post("/projects", async (req, res) => {
  const { name, location_lat, location_lng, geofence_radius_m } = req.body;
  if (!name || location_lat == null || location_lng == null) {
    return res.status(400).json({ error: "البيانات ناقصة (اسم المشروع والموقع)" });
  }
  const result = await pool.query(
    `INSERT INTO projects (name, location_lat, location_lng, geofence_radius_m)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, location_lat, location_lng, geofence_radius_m || 150]
  );
  res.json(result.rows[0]);
});

router.patch("/projects/:id", async (req, res) => {
  const { name, location_lat, location_lng, geofence_radius_m, status } = req.body;
  const result = await pool.query(
    `UPDATE projects SET
      name = COALESCE($1, name),
      location_lat = COALESCE($2, location_lat),
      location_lng = COALESCE($3, location_lng),
      geofence_radius_m = COALESCE($4, geofence_radius_m),
      status = COALESCE($5, status)
     WHERE id = $6 RETURNING *`,
    [name, location_lat, location_lng, geofence_radius_m, status, req.params.id]
  );
  res.json(result.rows[0]);
});

// ---------- متابعة الحضور لحظيًا ----------

// كل العمال الحاضرين دلوقتي (مفيش check-out)
router.get("/attendance/live", async (req, res) => {
  const result = await pool.query(
    `SELECT a.*, w.full_name AS worker_name, p.name AS project_name
     FROM attendance a
     JOIN workers w ON w.id = a.worker_id
     JOIN projects p ON p.id = a.project_id
     WHERE a.check_out_time IS NULL
     ORDER BY a.check_in_time DESC`
  );
  res.json(result.rows);
});

// سجل الحضور الكامل بفلترة بالتاريخ / المشروع
router.get("/attendance", async (req, res) => {
  const { from, to, project_id } = req.query;
  const conditions = [];
  const params = [];

  if (from) {
    params.push(from);
    conditions.push(`a.check_in_time >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`a.check_in_time <= $${params.length}`);
  }
  if (project_id) {
    params.push(project_id);
    conditions.push(`a.project_id = $${params.length}`);
  }
  const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";

  const result = await pool.query(
    `SELECT a.*, w.full_name AS worker_name, p.name AS project_name
     FROM attendance a
     JOIN workers w ON w.id = a.worker_id
     JOIN projects p ON p.id = a.project_id
     ${whereClause}
     ORDER BY a.check_in_time DESC`,
    params
  );
  res.json(result.rows);
});

// ---------- تقارير الإنجاز ----------

router.get("/reports", async (req, res) => {
  const { date, project_id } = req.query;
  const conditions = [];
  const params = [];
  if (date) {
    params.push(date);
    conditions.push(`r.report_date = $${params.length}`);
  }
  if (project_id) {
    params.push(project_id);
    conditions.push(`r.project_id = $${params.length}`);
  }
  const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";

  const result = await pool.query(
    `SELECT r.*, w.full_name AS worker_name, p.name AS project_name
     FROM daily_reports r
     JOIN workers w ON w.id = r.worker_id
     LEFT JOIN projects p ON p.id = r.project_id
     ${whereClause}
     ORDER BY r.created_at DESC`,
    params
  );
  res.json(result.rows);
});

// ---------- الطلبات (إجازة / سلفة / مشكلة) ----------

router.get("/requests", async (req, res) => {
  const { status } = req.query;
  const params = [];
  let whereClause = "";
  if (status) {
    params.push(status);
    whereClause = "WHERE req.status = $1";
  }
  const result = await pool.query(
    `SELECT req.*, w.full_name AS worker_name
     FROM requests req
     JOIN workers w ON w.id = req.worker_id
     ${whereClause}
     ORDER BY req.created_at DESC`,
    params
  );
  res.json(result.rows);
});

router.patch("/requests/:id", async (req, res) => {
  const { status, admin_note } = req.body;
  if (!["approved", "rejected", "pending"].includes(status)) {
    return res.status(400).json({ error: "حالة غير صحيحة" });
  }
  const result = await pool.query(
    `UPDATE requests SET status = $1, admin_note = $2, resolved_at = now()
     WHERE id = $3 RETURNING *`,
    [status, admin_note || null, req.params.id]
  );
  res.json(result.rows[0]);
});

// ---------- تقرير التكلفة الشهري لكل مشروع ----------

router.get("/cost-report", async (req, res) => {
  const { month, project_id } = req.query; // month format: 'YYYY-MM'
  if (!month) {
    return res.status(400).json({ error: "حدد الشهر (مثال: 2026-12)" });
  }
  const params = [month + "-01"];
  let projectFilter = "";
  if (project_id) {
    params.push(project_id);
    projectFilter = `AND a.project_id = $${params.length}`;
  }

  const result = await pool.query(
    `SELECT
       p.id AS project_id,
       p.name AS project_name,
       a.work_type,
       w.id AS worker_id,
       w.full_name AS worker_name,
       SUM(a.regular_hours) AS total_regular_hours,
       SUM(a.overtime_hours) AS total_overtime_hours,
       w.hourly_wage,
       w.overtime_multiplier,
       ROUND(SUM(a.regular_hours) * w.hourly_wage, 2) AS regular_cost,
       ROUND(SUM(a.overtime_hours) * w.hourly_wage * w.overtime_multiplier, 2) AS overtime_cost,
       ROUND(
         SUM(a.regular_hours) * w.hourly_wage +
         SUM(a.overtime_hours) * w.hourly_wage * w.overtime_multiplier, 2
       ) AS total_cost
     FROM attendance a
     JOIN workers w ON w.id = a.worker_id
     JOIN projects p ON p.id = a.project_id
     WHERE date_trunc('month', a.check_in_time) = date_trunc('month', $1::date)
       AND a.check_out_time IS NOT NULL
       ${projectFilter}
     GROUP BY p.id, p.name, a.work_type, w.id, w.full_name, w.hourly_wage, w.overtime_multiplier
     ORDER BY p.name, a.work_type, w.full_name`,
    params
  );

  // إجمالي عام لكل مشروع
  const totalsByProject = {};
  for (const row of result.rows) {
    if (!totalsByProject[row.project_id]) {
      totalsByProject[row.project_id] = { project_name: row.project_name, total: 0 };
    }
    totalsByProject[row.project_id].total += Number(row.total_cost);
  }

  res.json({ details: result.rows, totals: Object.values(totalsByProject) });
});

module.exports = router;
