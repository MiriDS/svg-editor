# Düyün: SVG və Lottie redaktoru

Brauzerdə işləyən peşəkar SVG və Lottie redaktorunu sıfırdan qur. İşləyən prototip və ekran şəkilləri `reference/` qovluğundadır. Məqsəd prototipin görünüşünü və davranışını saxlayıb onu təmiz, tipli, testli və istehsala hazır koda çevirməkdir.

## 1. Əvvəlcə bunları et

1. `reference/screens/` içindəki bütün şəkillərə bax. Görünüş üçün əsas mənbə onlardır.
2. `reference/prototype/Main.dc.html` faylını oxu. Fayl böyükdür, hissə-hissə oxu. İçində `<x-dc>` şablonu və `class Component` məntiqi var.
3. Prototipin alqoritmlərini (path parser, bbox, matrislər, SVG importu, Lottie çevrilməsi, zip) TypeScript modullarına köçür. `DCLogic`, `sc-if`, `sc-for`, `{{…}}` və `support.js` yalnız prototip mühitinə aiddir, onları köçürmə.
4. Qısa plan yaz, sonra mərhələlərlə işlə (bölmə 11). Hər mərhələnin sonunda testləri işə sal və commit et.

Bu sənədlə prototip arasında fərq olsa, bu sənəd üstündür. Kiçik detallarda özün qərar ver və README-də qeyd et. Yalnız geri qaytarılması çətin seçimdə mənə sual ver.

## 2. Texnologiya

- Vite, React, TypeScript (`strict: true`), son stabil versiyalar
- State: Zustand. Geri alma üçün dəyişməz (immutable) snapshot tarixçəsi
- Stil: CSS Modules və CSS dəyişənləri. Hazır UI kitabxanası istifadə etmə
- `paper` (yalnız core): fiqur birləşdirmə və kontur sadələşdirmə
- `lottie-web`, **light SVG build**: önizləmə. Tam build ifadələri `eval` ilə işlədir, yüklənən fayllar üçün təhlükəlidir, ona görə istifadə etmə
- `fflate`: `.lottie` arxivini oxumaq və yazmaq
- İkonlar: `lucide-static` (ISC) xətt üslubu, `@phosphor-icons/core` (MIT) dolu üslub
- Şriftlər: Inter və JetBrains Mono, layihənin içindən verilsin (`@fontsource`)
- Test: Vitest və Playwright. Paket meneceri: pnpm

Backend, qeydiyyat və analitika yoxdur. Fayllar istifadəçinin brauzerindən çıxmır. `paper`, `lottie-web` və ikon kitabxanası lazım olanda yüklənsin (lazy import).

## 3. Kod quruluşu

```
src/
  core/        React-dən asılı olmayan saf funksiyalar
    path/      parse, serialize, bbox, matrix, nodes, simplify
    svg/       import, export (svg, jsx, react-native, data uri)
    lottie/    read, write, build, colors, transform, issues
    boolean/   paper üzərində örtük
    text/      şrift konturları
  store/       sənəd, seçim, görünüş, tarixçə
  canvas/      SVG səhnə, tutacaqlar, alətlər (hər alət ayrı modul)
  panels/      qatlar, kitabxana, xassələr, animasiya, kod, zaman xətti
  dialogs/     başlanğıc, endirmə
  library/     ikon siyahısı və onu yaradan skript
  ui/          düymə, sahə, sürgü, seqment, rəng seçici
  i18n/az.ts   bütün interfeys mətnləri
```

`core/` heç vaxt React və ya store import etməsin. Bütün interfeys mətnləri Azərbaycan dilində, düzgün hərflərlə (ə, ı, ğ, ö, ü, ş, ç) və bir faylda olsun.

## 4. Məlumat modeli

```ts
type Seg = ['M', x, y] | ['L', x, y] | ['C', x1, y1, x2, y2, x, y] | ['Z'];

interface BaseNode {
  id: string; name: string; group: string | null;
  fill: string | 'none';
  gradient: null | { type: 'linear' | 'radial'; from: string; to: string; angle: number };
  stroke: string | 'none'; strokeWidth: number;
  cap: 'butt' | 'round' | 'square'; join: 'miter' | 'round' | 'bevel'; dash: 0 | 1 | 3;
  opacity: number; fillRule: 'nonzero' | 'evenodd';
  hidden: boolean; locked: boolean;
  anim: null | { type: AnimType; duration: number; delay: number; loop: boolean };
}
interface PathNode extends BaseNode { kind: 'path'; segs: Seg[] }
interface TextNode extends BaseNode { kind: 'text'; text: string; x: number; y: number; fontSize: number; fontFamily: string; fontWeight: string; rotation: number }

type AnimType = 'draw' | 'fade' | 'pop' | 'pulse' | 'spin' | 'swing' | 'bounce';
```

- Bütün fiqurlar (rect, circle, ellipse, line, polygon, polyline) importda mütləq koordinatlı M/L/C/Z seqmentlərinə çevrilir. Transformlar birbaşa nöqtələrə tətbiq olunur.
- Sənədin iki rejimi var: `svg` (node siyahısı) və `lottie` (orijinal JSON). Lottie rejimində JSON əsas mənbədir. Onu başqa modelə çevirib geri yığma, yoxsa dəstəklənməyən hissələr itər.
- Sürüşdürmə bir tarixçə addımıdır. Sürgü, rəng seçici və ox düymələri ilə ardıcıl kiçik dəyişikliklər də (900 ms daxilində) bir addımda birləşir.

## 5. Dizayn

Tünd, neytral, sıx peşəkar redaktor. Öz loqosu, öz ikon seçimi. Başqa məhsulun loqosunu və ya ekranını köçürmə.

| Token | Dəyər |
|---|---|
| Panel fonu | `#2A2A2C` |
| İş sahəsi | `#1B1B1D` |
| Sahə fonu | `#39393D` |
| Seqment fonu / aktiv hissə | `#1F1F21` / `#424247` |
| Düymə / hover | `#3A3A3E` / `#424247` |
| Ayırıcı xətt / haşiyə | `#3D3D41` / `#4B4B50` |
| Əsas mətn / ikinci mətn | `#F0F0F2` / `#B6B6BB` |
| Vurğu | `#2F6FED`, üzərində ağ mətn |
| Yapışma xətti | `#FF5C8A` |
| Xəbərdarlıq | fon `#3D3524`, mətn `#FFE0A3` |

- Şrift 12 px Inter, rəqəmlər `tabular-nums`, kod JetBrains Mono.
- Quruluş: yuxarı panel 48 px, sol panel 256 px, sağ panel 268 px, qalanı iş sahəsi. Alətlər iş sahəsinin aşağısında üzən paneldədir. Yapışma və tor düymələri yuxarı solda, yaxınlaşdırma yuxarı sağda, alətin adı və qısa izahı yuxarı ortadadır.
- Zaman xətti 216 px hündürlüyündədir, açılanda alət paneli yumşaq şəkildə yuxarı qalxır.
- Seçim: nazik vurğu rəngli çərçivə, ağ tutacaqlar, yuxarıda döndərmə nöqtəsi, aşağıda ölçü etiketi. Tutacaqların ölçüsü yaxınlaşdırmadan asılı olmasın.
- Hərəkət: panel və pəncərə girişləri 250–320 ms, hover 160 ms, başlanğıc ekranında əyrinin çəkilməsi. `prefers-reduced-motion` aktivdirsə, heç nə özü hərəkət etmir.
- 960 px-dən dar ekranda: iş sahəsi tam en, alətlər aşağıda üfüqi sürüşən zolaq, sol və sağ panellər aşağıdan açılan vərəq. Toxunma hədəfləri ən azı 44 px. İki barmaqla yaxınlaşdırma və sürüşdürmə işləsin.

## 6. SVG redaktoru

**Alətlər və qısayollar:** Seçim V, Düyün A, Qələm P, Karandaş B, Düzbucaqlı R, Ellips O, Çoxbucaqlı G, Ulduz S, Xətt L, Mətn T, Pipet I, Əl H (və ya Space), Yaxınlaşdırma Z.

- **Seçim:** klik, Shift ilə çoxlu seçim, çərçivə ilə seçim, sürüşdürmə, 8 tutacaqla ölçü, döndərmə (Shift: 15° addım). Qrupa klik bütün qrupu seçir, iki klik içindəki fiquru, yenə iki klik düyün redaktəsini açır.
- **Ağıllı yapışma:** başqa fiqurların və lövhənin kənar və mərkəzlərinə 6 px həddi ilə, xətt göstərməklə. Alt müvəqqəti söndürür.
- **Düyün:** nöqtə və tutacaqları sürüşdürmək, iki kliklə nöqtə əlavə etmək (Casteljau bölgüsü), silmək, hamar və künc, konturu sadələşdirmək. Qapalı konturun ilk və son nöqtəsi birlikdə hərəkət edir.
- **Qələm:** klik künc, sürümə əyri, ilk nöqtəyə klik bağlayır, Enter və ya Esc bitirir.
- **Karandaş:** nöqtələr sadələşdirilib hamar əyriyə çevrilir.
- **Fiqurlar:** birləşdir, çıx, kəsişmə, istisna. Düzləndirmə (6 növ), paylama (2 növ), çevirmə, qruplaşdırma, sıralama.
- **Xassələr:** X, Y, en, hündürlük, bucaq; dolğu (yox, rəng, xətti, radial); kontur (rəng, qalınlıq, uc, künc, qırıqlıq); şəffaflıq; mətn (məzmun, şrift, qalınlıq, kontura çevir).
- **Seçim olmayanda:** lövhənin ölçüsü və fonu, lövhəni çəkilənə görə kəsmək, sənəd palitrası (bir rəngi hər yerdə dəyişmək), `title` və `desc`, fayl ölçüsü.
- **Qatlar:** önizləmə, ad dəyişmə, sürüşdürüb sıralama, gizlətmə, kilid, qrupu yığmaq.
- **Kod:** canlı SVG kodu, redaktə edib tətbiq etmək, kopyalamaq.
- **Ümumi:** Ctrl/Cmd+Z, Shift+Z, C, V, D, G, Shift+G, A, S; Delete; oxlar 1, Shift ilə 10 vahid; `[` və `]` sıra; `0` ekrana sığdır; Ctrl və təkər kursora doğru yaxınlaşdırır.

**Import:** seçmək, sürüşdürüb atmaq, kod yapışdırmaq. Dəstəklə: `viewBox`, iç-içə transformlar, `<style>` klassları, inline stil, irsiyyət, `use` və `symbol`, qradiyentlər, `currentColor`, `fill-opacity`, `stroke-opacity`, sıxılmış arc flaqları (`a1 1 0 01.5.5`). Maska, filtr, `clipPath`, `pattern` və şəkil redaktə olunmur: sayını göstər və itə biləcəyini de.

**Təhlükəsizlik:** yüklənən SVG-ni heç vaxt `innerHTML` ilə səhifəyə qoyma. `DOMParser` ilə oxu və yalnız öz modelinə çevir. `script`, `on*` atributları və xarici linklər modelə düşməsin.

## 7. Kitabxana

- Ən azı 120 ikon və forma, xətt və dolu üslubda. Siyahı prototipdəki `ICONS` massivindədir. Onu `lucide-static` və `@phosphor-icons/core` paketlərindən yaradan skript yaz.
- Azərbaycan dilində axtarış, diakritikasız da işləsin (`urek` yazanda «Ürək» tapılsın).
- Bölmələr: Hamısı, Formalar, İnterfeys, Oxlar, Media, Ünsiyyət, Ticarət, Təbiət, Yol, Əşyalar, Mənim.
- Klik mərkəzə, sürüşdürmə buraxılan yerə əlavə edir. İkon lövhənin təxminən 26%-i ölçüsündə gəlir.
- Başqa SVG faylını hazırkı sənədə əlavə etmək. Seçimi «Mənim» bölməsində saxlamaq (IndexedDB).

## 8. Animasiya

- Effektlər: Çəkilmə, Peyda olma, Açılma, Nəbz, Fırlanma, Yellənmə, Sıçrayış. Müddət, gecikmə, dayanmadan təkrar, seçimi ardıcıl düzmək.
- Zaman xətti 4 saniyədir, zolağı sürüşdürmək gecikməni dəyişir.
- SVG exportunda CSS `@keyframes`, `transform-box: fill-box` və `prefers-reduced-motion` qaydası olsun.

## 9. Lottie

**Açmaq:** `.json` və `.lottie` (v1 `animations/`, v2 `a/`; arxivdəki şəkilləri fayla yerləşdir). Lottie olmayan və zədəli fayl üçün anlaşılan xəta göstər. Pleyer 6 saniyəyə hazır olmasa, köhnə animasiyanı ekranda saxlama, xəta ver.

**Redaktə (orijinal JSON üzərində):**
- Qatlar: seçmək, ad, gizlətmə (`hd`), çoxaltma, silmə, sıralama. Başqa qatın `parent`-i silinəndə onu boş qatla əvəz et. Maska ilə bağlı qatların (`tt`, `td`) sırasını dəyişmə.
- Mövqe, ölçü, dönmə, şəffaflıq: hərəkətlidirsə, dəyişiklik bütün açar kadrlara tətbiq olunur. Ayrılmış mövqeni (`p.s === true`) dəstəklə. Sürüşdürmədə bütün `parent` zəncirinin matrisini nəzərə al.
- Rənglər: bir qatda və ya bütün faylda. Statik və hərəkətli dolğu, kontur, qradiyent, rəng qatı, mətn və iç kompozisiyalar daxil.
- Sürət və müddət (`fr` vasitəsilə), ilk və son kadr, qatın vaxtı (`ip`, `op`, `st` birlikdə sürüşür).
- Fiqur və ya ikon əlavə etmək yeni qat yaradır. «Kadrı SVG kimi aç» görünən kadrı qat adları ilə SVG rejimində açır.
- İfadə, effekt, maska, 3D, şəkil: qatda xəbərdarlıq nişanı göstər, faylda dəyişmədən saxla.

**SVG-dən Lottie yaratmaq:** 60 kadr/san; 7 effektin hamısı; Çəkilmə `tm` ilə, dolğu ayrı qrupda; ease-in-out üçün `o:(.42,0)`, `i:(.58,1)`; döngülər fasiləsiz bağlansın deyə ümumi müddəti seç; mətni Inter konturlarına çevir (`reference/assets/inter-glyphs.json`).

## 10. Endirmə

- SVG rejimi: SVG, PNG (1, 2, 4, 8×), React, React Native (`react-native-svg`), Data URI, Lottie JSON, `.lottie`.
- Lottie rejimi: `.lottie`, Lottie JSON, görünən kadr SVG və ya PNG.
- Canlı önizləmə, fayl adı, dəqiqlik (0–4 onluq), optimallaşdırma, animasiyanı daxil etmək, əvvəlki və yeni ölçü, kopyalamaq.
- Dəqiqlik rəng dəyərlərinə tətbiq olunmasın. Açılmış Lottie yuvarlaqlaşdırılmasın.
- Yeni SVG-ni eyni redaktorda açanda görünüş dəyişməsin.

## 11. Mərhələlər

1. Layihə quruluşu, dizayn tokenləri, `core/path` və testləri
2. SVG import və export, testləri
3. Səhnə, yaxınlaşdırma, seçim, ölçü, döndərmə, tarixçə, yapışma
4. Çəkmə alətləri, düyün redaktəsi, fiqur birləşdirmə
5. Panellər, kitabxana, kod, başlanğıc və endirmə pəncərələri
6. Animasiya və zaman xətti
7. Lottie açmaq, redaktə, export
8. Mobil görünüş, əlçatanlıq, performans, README

Sənəd hər dəyişiklikdən sonra IndexedDB-də avtomatik saxlansın və səhifə yenilənəndə bərpa olunsun. Prototipdə bu yoxdur.

## 12. Qəbul şərtləri

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e` və `pnpm build` xətasız keçir.
- Vahid testləri: path parser (nisbi əmrlər, S/T, arc flaqları), bbox, matrislər, SVG import, Lottie rəng və transform, zip gediş-dönüşü.
- E2E testləri: fayl aç, sürüşdür, geri al; düzbucaqlı və ellipsi birləşdir; qələm və karandaş; mətn; ikon axtar və əlavə et; hər formatda endir; endirilən SVG və `.lottie` yenidən açılır.
- `reference/fixtures/` faylları ilə yoxla:
  - `import.svg`: klass, `use`, qradiyent, sıxılmış arc, viewBox sürüşməsi. Bir dəstəklənməyən element göstərilməlidir.
  - `lottie-complex.json`: `parent`, ayrılmış mövqe, iç kompozisiya, ifadə, effekt, şəkil. «Uşaq» qatını 50 px sağa çəkəndə ekranda düz 50 px sağa getməlidir. İfadə və effekt exportda qalmalıdır.
  - `lottie-broken.json`: redaktor donmamalı, xəta göstərməlidir.
- 500 fiqurlu sənəddə sürüşdürmə axıcı qalır, yalnız dəyişən fiqurlar yenidən çəkilir.
- Bütün idarə elementləri klaviatura ilə işləyir, ikon düymələrinin `aria-label`-i var, mətn kontrastı ən azı 4.5:1-dir.
- Əsas ekranları 1440×900 və 390×844 ölçüsündə çək və `reference/screens/` ilə müqayisə et.

## 13. Bu işə daxil deyil

Ayrı-ayrı açar kadrların redaktəsi, birgə iş, hesablar, bulud yaddaşı, After Effects ifadələrinin icrası. Quruluşu elə saxla ki, açar kadr redaktəsi sonra əlavə oluna bilsin.

Sonda qısa yaz: nə hazırdır, hansı testlər keçdi, nə yoxlanmadı və hansı qərarları özün verdin.
