const jwt = require("jsonwebtoken");

// يتأكد إن فيه توكن صحيح، ويحط بيانات المستخدم في req.user
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "لازم تسجل دخول" });
  }
  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, role: 'worker' | 'admin', username }
    next();
  } catch (err) {
    return res.status(401).json({ error: "جلسة الدخول منتهية، سجل دخول تاني" });
  }
}

// يتأكد إن المستخدم أدمن مش عامل
function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "غير مسموح، هذه الصفحة للإدارة فقط" });
  }
  next();
}

// يتأكد إن المستخدم عامل
function requireWorker(req, res, next) {
  if (req.user?.role !== "worker") {
    return res.status(403).json({ error: "غير مسموح" });
  }
  next();
}

module.exports = { requireAuth, requireAdmin, requireWorker };
