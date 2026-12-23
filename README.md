# Düyün

Brauzerdə işləyən SVG və Lottie redaktoru. Backend yoxdur: açılan fayllar brauzerdən çıxmır.

## İşə salmaq

```sh
corepack enable        # pnpm quraşdırılmayıbsa
pnpm install
pnpm dev               # http://localhost:5173
```

| Əmr | Nə edir |
|---|---|
| `pnpm build` / `pnpm preview` | istehsal quruluşu və onun yoxlanması |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | tiplər, ESLint, vahid testləri |
| `pnpm test:e2e` | Playwright testləri; sistemdə Google Chrome olmalıdır |
| `pnpm icons` | ikon kitabxanasını paketlərdən yenidən yaradır |

## Dokploy

Application yaradıb repozitoriyanı qoşun, sonra:

- **Build Type:** Dockerfile, **Dockerfile Path:** `Dockerfile`, **Docker Context Path:** `.`
- **Domains:** Container Port `80`, HTTPS açıq

Mühit dəyişəni, verilənlər bazası və volume lazım deyil.

## Quruluş

```
src/core/      saf funksiyalar: path, svg, lottie, boolean, text (React və store import etmir, ESLint yoxlayır)
src/store/     Zustand vəziyyəti və onu dəyişən funksiyalar
src/canvas/    SVG səhnə, tutacaqlar, Lottie pleyeri, tools/ içində hər alət ayrıca
src/panels/    qatlar, kitabxana, xassələr, animasiya, kod, zaman xətti
src/dialogs/   başlanğıc və endirmə
src/i18n/az.ts bütün interfeys mətnləri
design/        prototip, ekran şəkilləri və test faylları
```

- **Tarixçə.** `commit()` bir addım yazır; eyni açarla 900 ms daxilində gələn dəyişikliklər birləşir. Sürüşdürmə `takeSnapshot()` ilə başlayır, `commitSince()` ilə bir addım olur.
- **Alətlər.** `down()` hərəkəti təsvir edən obyekt qaytarır (`move`, `end`). Yeni alət üçün `canvas/tools/` içində modul yazıb `tools/index.ts` siyahısına əlavə edin.
- **Lottie.** Açılan JSON əsas mənbədir və yerində redaktə olunur. Açar kadrların qiymətini oxuyan və dəyişən funksiyalar `core/lottie/transform.ts` içindədir; açar kadr redaktoru onların üzərində qurula bilər.

## Təhlükəsizlik

- SVG `DOMParser` ilə oxunur və yalnız öz modelimizə çevrilir. Skript, hadisə atributu və xarici link modelə düşmür.
- `lottie-web`-in ifadələri icra etməyən light quruluşu işlədilir. Pleyerə verilən surətdən xarici şəkil və şrift ünvanları çıxarılır, endirilən faylda isə onlar qalır.
- İstehsal quruluşunda CSP yalnız öz ünvanımıza icazə verir.

## Qəbul edilmiş qərarlar

- Spesifikasiyadakı `reference/` qovluğu burada `design/` adlanır.
- TypeScript 6 işlədilir: `typescript-eslint` hələ 7-ni dəstəkləmir.
- Lottie qatı zaman xəttində sürüşəndə `ip`, `op`, `st` ilə birlikdə açar kadrlar da sürüşür. Formatda kadrların vaxtı kompozisiyaya görə yazılır, əks halda hərəkət yerində qalardı.
- Lottie qatının şəffaflığı 1%-dən aşağı düşmür: 0 bütün açar kadrların nisbətini silərdi.
- Mətn sahəsində Ctrl+Z mətnin öz geri almasıdır. Enter sahədən çıxır.
- Animasiya oynayanda lövhəyə ilk klik onu dayandırır.
- Faylın adı tarixçəyə düşmür.

## Məlum məhdudiyyətlər

- İkidən çox rəngli SVG qradiyentinin yalnız ilk və son rəngi saxlanır.
- Dolğu və konturun şəffaflığı fərqlidirsə, import fiquru iki yerə ayırır.
- Çəkilmə effekti CSS-də qırıq xətlə birlikdə işləyəndə xətt bütöv görünür.
- Kontura çevrilən mətn həmişə Inter olur və hərflərarası uyğunlaşdırma (kerning) tətbiq olunmur.
- Bir neçə animasiyası olan `.lottie` arxivinin birincisi açılır.
- Maska, filtr, `clipPath`, `pattern` və şəkil SVG importunda düşür; sayı göstərilir.

## Lisenziyalar

İkonlar: Lucide (ISC), Phosphor (MIT). Şriftlər: Inter, JetBrains Mono (OFL).
