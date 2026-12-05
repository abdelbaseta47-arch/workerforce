require("dotenv").config();
const bcrypt = require("bcryptjs");
const pool = require("./db");

async function seed() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_FULL_NAME || "Admin";

  if (!username || !password) {
    console.error("لازم تحط ADMIN_USERNAME و ADMIN_PASSWORD في ملف .env الأول");
    process.exit(1);
  }

  const exists = await pool.query("SELECT id FROM admins WHERE username = $1", [username]);
  if (exists.rows.length > 0) {
    console.log("الحساب ده موجود بالفعل");
    process.exit(0);
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    "INSERT INTO admins (username, password_hash, full_name) VALUES ($1, $2, $3)",
    [username, hash, fullName]
  );
  console.log(`تم إنشاء حساب الأدمن بنجاح: ${username}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
