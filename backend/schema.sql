-- نظام متابعة العمال - هيكل قاعدة البيانات (PostgreSQL)

CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100),
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workers (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  hourly_wage NUMERIC(10,2) NOT NULL DEFAULT 0,
  overtime_multiplier NUMERIC(3,2) NOT NULL DEFAULT 1.5,
  daily_work_hours NUMERIC(4,2) NOT NULL DEFAULT 8,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  location_lat DOUBLE PRECISION NOT NULL,
  location_lng DOUBLE PRECISION NOT NULL,
  geofence_radius_m INTEGER NOT NULL DEFAULT 150,
  status VARCHAR(20) NOT NULL DEFAULT 'active', -- active / paused / completed
  created_at TIMESTAMP DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE work_type_enum AS ENUM ('تصنيع', 'تركيب');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id),
  project_id INTEGER NOT NULL REFERENCES projects(id),
  work_type work_type_enum NOT NULL,
  check_in_time TIMESTAMP NOT NULL,
  check_in_lat DOUBLE PRECISION,
  check_in_lng DOUBLE PRECISION,
  check_in_in_range BOOLEAN,
  check_in_distance_m INTEGER,
  check_out_time TIMESTAMP,
  check_out_lat DOUBLE PRECISION,
  check_out_lng DOUBLE PRECISION,
  check_out_in_range BOOLEAN,
  regular_hours NUMERIC(5,2),
  overtime_hours NUMERIC(5,2),
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS daily_reports (
  id SERIAL PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id),
  project_id INTEGER REFERENCES projects(id),
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE request_type_enum AS ENUM ('إجازة', 'سلفة', 'مشكلة', 'أخرى');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE request_status_enum AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS requests (
  id SERIAL PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id),
  type request_type_enum NOT NULL,
  description TEXT,
  status request_status_enum NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  created_at TIMESTAMP DEFAULT now(),
  resolved_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_attendance_worker ON attendance(worker_id);
CREATE INDEX IF NOT EXISTS idx_attendance_project ON attendance(project_id);
CREATE INDEX IF NOT EXISTS idx_attendance_checkin ON attendance(check_in_time);
CREATE INDEX IF NOT EXISTS idx_reports_worker ON daily_reports(worker_id);
CREATE INDEX IF NOT EXISTS idx_requests_worker ON requests(worker_id);
