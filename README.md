# ai-order-parser

پلتفرم چندفروشگاهی برای ورود و مدیریت سفارش — دستی، CSV و هوش مصنوعی.

## ساختار

- `backend/` — Django REST API (JWT، سفارش‌ها، محصولات، آپلود فایل، استخراج AI)
- `frontend/` — رابط کاربری React (Vite + TypeScript + Tailwind)

## اجرای بک‌اند

```bash
cd backend
# فایل .env با SECRET_KEY، DEBUG، DB_* و DEEPSEEK_API_KEY
source ../venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

API روی `http://127.0.0.1:8000/api/v1/`

## اجرای فرانت‌اند

```bash
cd frontend
npm install
npm run dev
```

فرانت روی `http://127.0.0.1:5173` اجرا می‌شود و درخواست‌های `/api` را به بک‌اند پروکسی می‌کند.

## قابلیت‌های UI

- ثبت‌نام / ورود JWT (بدون اجبار ساخت فروشگاه)
- ساخت فروشگاه در هر زمان، مدیریت اعضا و نقش‌ها (مالک می‌تواند مدیر اضافه کند)
- کاتالوگ محصولات
- سفارش دستی، ویرایش پیش‌نویس، تأیید (مدیر+)
- ورود هوشمند: آپلود CSV/تصویر/PDF و استخراج از متن
