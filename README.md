# CRAY PARK

React və Express əsaslı avtopark idarəetmə sistemi.

## Yerli işə salma

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm start --prefix backend
```

İkinci terminalda `npm start --prefix frontend` işlədin. React paneli `http://localhost:3000`, Express API-si `http://localhost:4000` ünvanında açılır. Yerli məlumatlar `backend/data.json` faylında, şəkillər `backend/uploads` qovluğunda saxlanılır. Yerli qeydiyyat üçün `POST /api/auth/register` sorğusuna `email` və `password` sahələri göndərin.

## GitHub və Vercel

1. Repozitoriyanı Vercel-də **Add New → Project** ilə GitHub-dan import edin. **Root Directory** kimi repozitoriyanın kökünü seçin. Yığım, çıxış qovluğu və API üçün `vercel.json` və `api/` artıq layihədədir.
2. Vercel Marketplace-dən PostgreSQL bazası qoşun. Tətbiq `DATABASE_URL` və ya `POSTGRES_URL` dəyişənindən istifadə edir. Preview və Production üçün ayrıca baza və ya PostgreSQL branch seçin.
3. Production üçün `JWT_SECRET` dəyəri yaradın. Məsələn, `openssl rand -hex 32` ilə.
4. Təmiz baza ilə başlayırsınızsa, `CRAY_ADMIN_EMAIL` və `CRAY_ADMIN_PASSWORD` dəyişənlərini Vercel-də əlavə edin. İlk uğurlu giriş hesabı yaradır. İlk girişdən sonra bu iki dəyişəni silib yenidən yayımlaya bilərsiniz. Şifrə minimum 8 simvol, maksimum 72 bayt olmalıdır.
5. Vercel-də deploy edin və `/api/health` ünvanını yoxlayın. React və Express eyni domeni paylaşır. Panellə əlaqəli ayrıca API URL-si tələb olunmur.

Vercel-də avtomobillər, sürücü məlumatları, ödənişlər, servis qeydləri, şəkillər və geri qaytarma məlumatları PostgreSQL-də saxlanılır. Avtomobil məlumatları və şəkillər hesaba girişdən sonra açılır.

## Mövcud yerli məlumatları köçürmək

Yerli məlumatları serverə köçürmək istəyirsinizsə, bunu ilk hesab yaradılmazdan əvvəl edin. PostgreSQL bağlantısını terminalda `DATABASE_URL` kimi təyin edin və işlədin.

```bash
node backend/import-local.js
```

Skript standart olaraq `backend/data.json` və `backend/uploads` mənbələrini oxuyur. Başqa mənbə üçün JSON faylını və şəkil qovluğunu ardıcıl arqument kimi verin. İdxal mövcud bazanın üzərinə yazmır və hər hansı şəkil köçürülə bilmədikdə əməliyyatı dayandırır. Yerli verilənlər faylı və şəkillər Git ilə göndərilmir.
