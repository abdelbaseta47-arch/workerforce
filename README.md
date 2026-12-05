# نظام متابعة حركة العمال - Arkan Al Khaleej

نظام متكامل لمتابعة حضور وانصراف العمال بالموقع الجغرافي (GPS)، وربطهم بالمشاريع،
وحساب تكلفة العمالة (أجور عادية + أوفر تايم) لكل مشروع تلقائيًا.

## محتويات المشروع

```
workforce-tracker/
├── backend/          السيرفر وقاعدة البيانات (Node.js + PostgreSQL)
└── public/           صفحة العامل ولوحة تحكم الإدارة (HTML/JS) - لازم يفضل اسمها "public" بالظبط عشان Vercel
```

## الخيار المجاني بالكامل (Vercel + Supabase) - الأسهل والأنسب ليك

النسخة دي مجانية 100%، من غير أي اشتراك شهري أو سنوي، ومن غير ما تفتح Terminal خالص.

### 1) هيّئ قاعدة بيانات مجانية على Supabase
1. اعمل حساب مجاني على [supabase.com](https://supabase.com).
2. اعمل "New Project" (هيطلب منك باسورد لقاعدة البيانات - احفظها).
3. من القائمة الجانبية: **SQL Editor** > الصق محتوى ملف `backend/schema.sql` كامل > دوس **Run**.
4. من **Project Settings > Database** > انسخ **Connection pooling string** (Transaction mode، بورت 6543) - ده اللي هيبقى `DATABASE_URL`.

### 2) ارفع الكود على GitHub (من غير أوامر، كله بالماوس)
1. اعمل حساب مجاني على [github.com](https://github.com) لو معندكش.
2. اعمل "New repository" واسمه مثلاً `workforce-tracker`.
3. من نفس صفحة المستودع، دوس **"uploading an existing file"** واسحب كل محتويات المجلد اللي بعتهولك (كله، بما فيه `api/` و `vercel.json` و `package.json`) وارفعها.

### 3) اربط المشروع بـ Vercel
1. اعمل حساب مجاني على [vercel.com](https://vercel.com) (تقدر تدخل بحساب GitHub بتاعك مباشرة).
2. دوس **"Add New Project"** واختار المستودع اللي رفعته.
3. قبل ما تدوس Deploy، افتح **Environment Variables** وضيف:
   - `DATABASE_URL` = السترينج اللي نسختها من Supabase
   - `JWT_SECRET` = أي نص عشوائي طويل تخترعه
   - `SETUP_SECRET` = أي نص عشوائي تاني (هتستخدمه مرة واحدة بس في الخطوة الجاية)
4. دوس **Deploy**. بعد دقيقة أو اتنين هيدّيك رابط شغال زي `yourproject.vercel.app`.

### 4) أنشئ أول حساب أدمن (مرة واحدة بس، بضغطة زرار)
افتح `https://yourproject.vercel.app/setup.html`، املا البيانات (كلمة السر السرية = نفس `SETUP_SECRET`)، ودوس "إنشاء الحساب". خلاص، دلوقتي تقدر تدخل من `admin.html` بنفس البيانات دي.

**ملحوظة**: لو عايز تحدّث الكود بعدين (تضيف خاصية جديدة)، تعمل ده عن طريق رفع نسخة جديدة من الملفات على نفس المستودع في GitHub، و Vercel بينشرها تلقائيًا من غير أي خطوة إضافية.

---

## الخيار التاني: VPS (لو حبيت تحكم كامل أو توسع أكبر مستقبلًا)

### 1) جهّز السيرفر
- اشترك في VPS بسيط (Hetzner / DigitalOcean / غيرهم) - خطة ~5-10 دولار شهريًا كافية جدًا للبداية.
- نظام تشغيل Ubuntu 22.04 أفضل اختيار.

### 2) ثبّت المتطلبات على السيرفر
```bash
# تحديث النظام
sudo apt update && sudo apt upgrade -y

# تثبيت Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# تثبيت PostgreSQL
sudo apt install -y postgresql postgresql-contrib
```

### 3) جهّز قاعدة البيانات
```bash
sudo -u postgres psql
CREATE DATABASE workforce_tracker;
CREATE USER tracker_user WITH ENCRYPTED PASSWORD 'ضع_كلمة_مرور_قوية_هنا';
GRANT ALL PRIVILEGES ON DATABASE workforce_tracker TO tracker_user;
\q
```

ثم نفّذ ملف الهيكل:
```bash
psql -U tracker_user -d workforce_tracker -f backend/schema.sql
```

### 4) اضبط إعدادات الباك إند
```bash
cd backend
cp .env.example .env
# افتح ملف .env وعدّل:
# - DATABASE_URL برقم المستخدم وكلمة المرور الصح
# - JWT_SECRET بنص عشوائي طويل
# - ADMIN_USERNAME و ADMIN_PASSWORD لأول حساب أدمن (حسابك انت)

npm install
npm run seed-admin   # ينشئ أول حساب أدمن (أنت)
npm start            # يشغل السيرفر
```

السيرفر هيشتغل على `http://your-server-ip:4000` وهيخدم الواجهة الأمامية تلقائيًا
من نفس المسار (مفيش حاجة تانية محتاج تشغلها).

### 5) خطوة مهمة جدًا: لازم HTTPS
متصفحات الموبايل **مش بتسمح بتحديد الموقع (GPS)** غير لو الموقع شغال على
رابط آمن (`https://`)، مش `http://`. يعني لازم تعمل:
- دومين (اسم موقع) يشاور على السيرفر بتاعك.
- شهادة SSL مجانية عن طريق Nginx + Certbot (Let's Encrypt).

خطوات مختصرة:
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
# اعمل Nginx reverse proxy يحوّل من البورت 443 (https) للبورت 4000
sudo certbot --nginx -d yourdomain.com
```

### 6) خليه يفضل شغال دايمًا (حتى لو السيرفر اتعمله reboot)
```bash
sudo npm install -g pm2
pm2 start src/server.js --name tracker
pm2 startup
pm2 save
```

## استخدام النظام

- **رابط الإدارة**: `https://yourdomain.com/admin.html`
- **رابط العمال**: `https://yourdomain.com/worker.html`
  - أنشئ حساب لكل عامل من لوحة تحكم الإدارة (تبويب "العمال") قبل ما يقدر يدخل.
  - أضف كل مشروع وإحداثياته من تبويب "المشاريع" (تقدر تجيبها من خرائط جوجل بالضغط المطول على الموقع).

## ملاحظات مهمة

- كل عامل له حساب منفصل تمامًا (اسم مستخدم + كلمة مرور)، ومينفعش يشوف بيانات زميله.
- العامل مش بيشوف أي أجور أو رواتب، بس بيشوف اسم المشروع ونوع الشغل.
- لو العامل سجل حضور من بره نطاق المشروع المحدد، النظام بيسجله برضه لكن بيحط علامة "خارج النطاق" تظهر للإدارة في تبويب "الحضور الحي".
- تقرير التكلفة الشهري بيحسب: (الساعات العادية × أجر الساعة) + (ساعات الأوفر تايم × أجر الساعة × معامل الأوفر تايم)، لكل عامل ولكل مشروع.

## التوسعات المقترحة في المرحلة الجاية

- تصدير تقرير التكلفة كملف Excel/PDF مباشرة من لوحة التحكم.
- إشعارات فورية للإدارة (مثلاً عبر واتساب أو تيليجرام) لما عامل يسجل حضور خارج النطاق.
- صفحة لتعديل/حذف المشاريع والعمال من الواجهة (حاليًا بعض التعديلات تحتاج استدعاء الـ API مباشرة).
