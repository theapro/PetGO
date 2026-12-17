# PetGO — Uy hayvonlariga g'amxo'rlik platformasi

**PetGO** — uy hayvonlari egalari va tasdiqlangan pet-sitterlarni bog‘lovchi zamonaviy platforma.  
Bitta akkaunt orqali **Pet egasi** va **Pet-sitter** rejimlarida ishlash, 1 bosishda band qilish hamda **elektron shartnoma (PDF)** tuzish mumkin.

---

## 1. Tezkor ishga tushirish (4 qadam)

### Talablar
- **Node.js 20+** va **pnpm** (`npm i -g pnpm`)
- **PostgreSQL 16+** (yoki `docker compose up -d`)

### Qadamlar

```bash
# 1. Loyihani yuklab olish
git clone https://github.com/theapro/PetGO.git
cd PetGO

# 2. Sozlama faylini nusxalash (.env ichida DATABASE_URL ni tekshiring)
cp .env.example .env

# 3. Kutubxonalarni o'rnatish
pnpm install

# 4. Baza jadvallarini yaratish va demo ma'lumotlarni yuklash
pnpm exec prisma generate
pnpm run db:migrate
pnpm run db:seed

# 5. Loyihani ishga tushirish (DB + API + Frontend bitta buyruqda)
pnpm run dev
```

Brauzerda oching: **http://localhost:3000**

> Agar PostgreSQL Docker orqali ishlatilsa, 4-qadamdan oldin `docker compose up -d` buyrug‘ini bajaring.

---

## 2. Taqdimot (Presentation) uchun 5 daqiqalik ssenariy

Taqdimot vaqtida parol terish shart emas — **Demo rejim** tayyor holatda ishlaydi.

### 1-qadam — Bosh sahifa va qidiruv (1 daqiqa)
- **`/`** sahifasini ko‘rsating: 4 ta xizmat turi (*Uy mehmonxonasi, Kunduzgi parvarish, Sayr qildirish, Uyda xabar olish*) va tasdiqlangan sitterlar.
- **`/search`** sahifasiga o‘ting: **9 ta tayyor e’lon**, tuman, hayvon turi, narx va sana bo‘yicha filtrlashni ko‘rsating.

### 2-qadam — Tezkor kirish (30 soniya)
- **`/login`** sahifasida **“Pet egasi sifatida kirish”** tugmasini bosing (Aziza Karimova — *Rex* va *Momiq* hayvonlari tayyor).

### 3-qadam — Band qilish va Elektron shartnoma (1.5 daqiqa)
- Istalgan e’lonni oching: mos hayvon va sana avtomatik tanlangan bo‘ladi → **“Band qilish”** tugmasini bosing.
- Ochilgan bandlov sahifasida **“Shartnomani hozir tuzish”** tugmasini bosing.
- Shartnoma sahifasida katakchani belgilab **“Shartnomani qabul qilish”** tugmasini bosing va **PDF** nusxasini yuklab olib ko‘rsating.

### 4-qadam — Bitta akkauntda 2 rejim (1 daqiqa)
- Kabinetda (**`/dashboard/owner`**) chap menyuni ko‘rsating: *Umumiy, Buyurtmalarim, Mening hayvonlarim, Xabarlar, Shartnomalar*.
- Yuqori paneldagi **Pet egasi ↔ Pet-sitter** tugmasini bosib, chiqib-kirmasdan sitter kabinetiga o‘tishini namoyish qiling.

### 5-qadam — Admin panel (1 daqiqa)
- **`/admin/login`** → **“Admin demo”** tugmasi bilan kiring.
- **Sitter verifikatsiyasi**, **E’lonlar moderatsiyasi**, **Shartnomalar**, **Huquqiy hujjatlar** (O‘zbekiston qonunchiligi bo‘yicha 8 ta shablon) va **Audit jurnali** bo‘limlarini ko‘rsating.

---

## 3. Tayyor Demo akkauntlar

| Rol | Foydalanuvchi | Kirish yo‘li |
|---|---|---|
| **Pet egasi** | Aziza Karimova | `/login` → *Pet egasi sifatida* |
| **Pet-sitter** | Sardor Rahimov | `/login` → *Pet-sitter sifatida* |
| **Administrator** | Kamola Nazarova | `/admin/login` → *Admin demo* |

---

## 4. Foydali buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `pnpm run dev` | Loyihani to‘liq ishga tushirish (`http://localhost:3000`) |
| `pnpm run db:seed` | Demo ma’lumotlarni qayta yuklash (dublikatsiz) |
| `pnpm test` | Avtomatlashtirilgan API va shartnoma testlari (12 ta test) |
| `pnpm run typecheck` | TypeScript tekshiruvi |
| `pnpm run lint` | ESLint kod tekshiruvi |
| `pnpm run build` | Production build yaratish |

---

## Texnologiyalar
- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS, Lucide Icons
- **Backend:** Express.js, TypeScript, Zod, PDF generator
- **Ma’lumotlar bazasi:** PostgreSQL + Prisma ORM
