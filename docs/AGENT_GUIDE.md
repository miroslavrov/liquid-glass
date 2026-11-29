# Инструкция для агента: Liquid Glass один в один как iOS 27

Ты дорабатываешь библиотеку `liquid-glass`: браузерный (WebGL2, без зависимостей) клон Apple Liquid Glass.
Цель: в Chrome, Safari и Firefox стекло и контролы визуально неотличимы от iOS 27 (и macOS 27) — пиксель в пиксель, включая жесты и анимации.

## 0. Главные правила

1. **Работать без остановки до 12:00 по Москве** (`TZ=Europe/Moscow date`). Нельзя заканчивать работу словами «готово» или «всё сделано». Закончил задачу → перепроверь её в другом браузере или на другом фоне, сними новые эталоны и бери следующую задачу из бэклога (раздел 7). Бэклог закончился → ищи новые отличия от iOS (раздел 5) и добавляй их в бэклог.
2. **Никаких сторонних runtime-зависимостей** в `src/`. Для инструментов анализа в `tools/` можно Python + numpy (в venv), ffmpeg и Node.
3. **Ассеты Apple (картинки из Figma-кита, SF Symbols и т. п.) в репозиторий не копировать.** Можно брать только числа (параметры) и свои скриншоты симулятора.
4. **Git только локально.** Маленькие коммиты; в сообщении — что изменил и цифры до/после. На удалённый репозиторий пушить только по прямой просьбе владельца и туда, куда он скажет.
5. **Каждое изменение подтверждать цифрами и картинкой** (раздел 4). Если среднее отличие (RMSE) выросло больше чем в одной комбинации фон/тема и визуально лучше не стало — откатывай.
6. Не ломать производительность: после изменений шейдера или рендера запускай бенчмарк (раздел 6). Цель: 60 fps при скролле демо.
7. Веди журнал в `NOTES.md` в корне: гипотеза → что сделал → цифры → вывод. Перед новой задачей перечитывай его, чтобы не ходить по кругу.

Полезный репозиторий для идей: https://github.com/morluto/rea

## 1. Устройство кода

| Файл | Что внутри |
|---|---|
| `src/glass.js` | класс `Glass`: общий RAF-цикл, параметры, uniforms, CSS-тень `.lg-shadow`, CSS-фолбэк |
| `src/render/gl.js` | WebGL2: загрузка фона, общий размытый слой на каждый уровень блюра, атлас (все элементы рисуются за кадр одним проходом, потом копируются в canvas элементов) |
| `src/render/shaders.js` | шейдеры: SDF суперэллипса, линза, тон, заливки Figma, ободок, блики, касание |
| `src/core/presets.js` | материалы. **`MEASURED`** — модель, снятая с iOS (линза, тон, блюр); `MATERIALS` — значения из Figma (для tint, knob и т. п.) |
| `src/components/jelly.js` | пружины, желе, растяжение и rubber-band при перетягивании |
| `src/components/controls.js` | кнопка, слайдер, тоггл, сегменты, таббар |
| `demo/index.html` | песочница со всеми элементами и ползунками параметров |
| `demo/compare.html` | стенд 402×874 pt: те же 7 стёкол, что в эталоне iOS (`?bg=pattern|blobs&dark=0|1&p=<json>`) |
| `reference/shots/` | эталонные скриншоты iOS 27 (iPhone 18 Pro, 3x): `glass-*`, `controls-*`, `buttons-*`, `tabbar-*`, `slider.mp4` |
| `reference/ios-app/` | SwiftUI-приложение для эталонов (`SCREEN=glass|controls|buttons|tabbar|probe`) |
| `reference/probe/` | замерочные фоны (градиенты и однотонные), раскладка `layout.json`, скрипт съёмки, снятые кадры `shots/` |
| `tools/` | съёмка, сравнение, калибровка, анализ замеров, бенчмарк (раздел 3) |

## 2. Что уже известно про iOS 27 (замеры, `tools/probe`)

Метод: кладём стекло на однотонные фоны (уровни 0/64/128/192/255 и R/G/B) и на градиенты по x и y. Однотонные дают тоновую кривую в каждом пикселе. Через неё обращаем градиент и узнаём, **откуда пиксель стекла берёт фон**.

- **Линза:** на расстоянии `e` pt от края стекло берёт фон на `r(e) = A·(1 − e/b)^3` pt **ближе к центру** (по нормали внутрь). Отсюда зеркальные отражения у краёв.
  - Clear: `A = min(42.5, 0.475·size)`, `b = min(23.5, 7 + 0.27·size)`, где size — меньшая сторона. Точность ±0.3 pt.
  - Regular: декодирование градиента у Regular искажено, потому что его тон подстраивается под фон. На живом фоне линза Regular выглядит как у Clear, поэтому пока стоит та же модель. **Это нужно перепроверить** (бэклог).
- **Хроматической аберрации почти нет:** R, G и B смещаются одинаково (разница < 0.3 pt).
- **Тон (вход → выход для серого, sRGB 0..255):**
  - Clear (одинаково в светлой и тёмной теме): `[0,64,128,192,255] → [32,93,154,215,255]`, насыщенность ≈1.06 (Rec.709 luma).
  - Regular light: ≈`133 + 0.47·in`, крупные формы чуть светлее. Regular dark: `[32,89,134,165,184]` для маленьких форм и `[32,81,116,129,122]` для крупных.
- **Блюр растёт с размером:** капсула 64 pt почти резкая, прямоугольник 180 pt сильно размыт. Сейчас закон `BLUR_REGULAR = [min, start, slope, max]` подобран примерно.
- **Ободок:** у капсул и прямоугольников в полосе 0.7–3 pt от края светлее на +10…17 из 255, у кругов почти без изменения. Похоже на направленный свет.

- **Слияние (GlassEffectContainer, spacing S).** `SCREEN=merge GAP=g BG=probe-k64` в эталонном приложении даёт статичные кадры, `tools/probe/merge_neck.py` меряет шейку между двумя кругами 80 pt. При S=40: шейка 50 / 44 / 36,7 / 0 pt при зазоре 0 / 5 / 10 / 20. Поверхность слитого тела там, где до обеих фигур одинаково `0.179·S + 0.14·gap` → полиномиальный smin с `k = 4·(0.179·S + 0.14·gap)` на пару (`GlassGroup` в `src/glass.js`, `uNb*` в шейдере). Шейка рвётся при gap ≈ S/2, выпуклость к соседу видна до ≈ 1.6·S. Браузер совпадает с iOS до 0,1 pt (`demo/merge.html?bg=probe-k64&gap=g`). Каждый член группы рисует только свою половину (ближайшую к своей фигуре), поэтому швов нет.
- **Ручка слайдера** (`reference/shots/slider.mp4`, браузерный двойник `demo/controls.html`, `tools/press-shots.mjs ... .lg-knob`): в покое белая капсула ~36×24 pt; при зажатии за ≤0,1 с превращается в Clear-линзу ~59×39 pt (×1,55–1,6). Линза по закону Clear (`r(e)=A(1-e/b)^3`), без тон-кривой и без блюра: осветление внутри даёт сама линза. Трек и заливка под линзой не увеличены (magnify 1).
- **Нажатие кнопки** (`reference/shots/button-press.mp4`, `tools/gesture-track.mjs`): ×1,20 за ~0,3 с (пружина 0,35 с, ζ 0,85), за пальцем 1–2 pt, отпускание — пружина 0,4 с, ζ 0,41: недолёт до 0,952 через 0,2 с, перелёт 1,02, покой через 0,55 с. Содержимое масштабируется вместе со стеклом (`Jelly` `content: true`).

## 3. Инструменты

Все команды запускаются из корня репозитория. Сервер: `python3 -m http.server 8123 --bind 127.0.0.1`.

| Команда | Что делает |
|---|---|
| `tools/shot.sh "demo/compare.html?bg=pattern&dark=0" out/web.png` | headless-скриншот Chrome 402×874 @3x |
| `tools/diff.sh reference/shots/glass-pattern-d0.png out/web.png` | RMSE каждого из 7 элементов против iOS (меньше — лучше) |
| `python3 tools/calibrate.py <0|1>` | координатный спуск по параметрам Figma-модели (старый подход) |
| `python3 tools/calibrate2.py <0|1>` | подбор тона и блюра Regular в модели `MEASURED` (линза фиксирована) |
| `reference/ios-app/build.sh` → `reference/probe/shoot.sh <udid>` | собрать приложение-эталон и снять 80 замерочных кадров с симулятора |
| `~/venvs/lg/bin/python tools/probe/analyze.py A clear 0 out/probe/A-clear-0.json` | обратить замеры в профиль линзы и тон |
| `P=3 ~/venvs/lg/bin/python tools/probe/fit.py` | подогнать A, b и тон по всем `out/probe/*.json` |
| `CDP_PORT=9333 node tools/cdp.mjs "http://127.0.0.1:8123/demo/index.html" "$(cat tools/bench-scroll.js)"` | бенчмарк скролла в настоящем (не headless) Chrome |

Chrome с CDP запускается так:
`open -na "Google Chrome" --args --remote-debugging-port=9333 --user-data-dir=$HOME/cprof --no-first-run`

**Сравнение глазами (обязательно вместе с цифрами).** Подставь `x y w h` элемента в pt из `tools/diff.sh`:
```bash
c="crop=$((w*3)):$((h*3)):$((x*3)):$(((y+62)*3))"
# бок о бок: слева iOS, справа браузер
ffmpeg -v error -y -i reference/shots/glass-pattern-d0.png -i out/web.png -lavfi "[0]$c[a];[1]$c[b];[a][b]hstack" out/side.png
# разница, усиленная в 4 раза: где светло, там отличие
ffmpeg -v error -y -i reference/shots/glass-pattern-d0.png -i out/web.png -lavfi "[0]$c,format=rgb24[a];[1]$c,format=rgb24[b];[a][b]blend=all_mode=difference,lutrgb=r=val*4:g=val*4:b=val*4" out/diff.png
```

Всегда прогоняй все 4 комбинации: `pattern` и `blobs` × `dark=0` и `dark=1`.

## 4. Рабочий цикл (повторять до 12:00 МСК)

1. `TZ=Europe/Moscow date`; перечитай `NOTES.md`.
2. Сними текущие цифры: 4 комбинации × `tools/diff.sh`; запиши в журнал.
3. Выбери элемент с наибольшим отличием или задачу из бэклога.
4. Посмотри на картинки бок о бок и на разницу. Сформулируй **одну** гипотезу (например: «у края Regular светлее на 15 и полоса шире на 1 pt»).
5. Если не хватает данных, сними новый эталон: добавь экран или раскладку в `reference/ios-app/App.swift` либо `reference/probe/layout.json`, пересобери и сними.
6. Внеси минимальное изменение и прогони пункт 2 ещё раз, плюс картинки.
7. Стало лучше → коммит с цифрами. Стало хуже → откат и запись в журнал, почему не сработало.
8. Каждые 3–4 цикла:
   - бенчмарк скролла;
   - проверка демо в Safari и Firefox;
   - на macOS ещё iOS Safari в симуляторе: `xcrun simctl openurl booted http://127.0.0.1:8123/demo/`, тапы и перетягивания.
9. Вернись к пункту 1. **Не останавливайся.**

## 5. Как искать новые отличия, если бэклог кажется пустым

- Другие фоны: фото, текст, тёмные и светлые однотонные, видео.
- Другие размеры и формы: 28–44 pt кнопки, длинные капсулы, большие карточки, сильно скруглённые прямоугольники.
- Светлая и тёмная тема, Clear и Regular, tint-цвета.
- Контролы против `reference/shots/controls-*`, `buttons-*`, `tabbar-*`.
- Движение: сравни `reference/shots/slider.mp4` покадрово (`ffmpeg -i slider.mp4 out/f%03d.png`) с записью экрана демо: вытягивание ручки, желе при быстром рывке, отскок.
- Жесты: зажать и тянуть кнопку, слайдер за край, тоггл, сегменты, таббар.
- Края: антиалиасинг контура, тонкая тёмная обводка, светлый ободок, тени.
- Производительность: 20+ элементов, длинный скролл, `devicePixelRatio` 1, 2 и 3.

## 6. Производительность

- Бенчмарк из раздела 3 должен давать `avgFrame ≈ 16.6` и `p95 < 20`.
- Нельзя копировать canvas элемента сразу после отрисовки (даёт синхронизацию с GPU на каждый элемент). Рисуй через очередь `render()` + `flush()`.
- Новые размытия: только через общий кэшированный слой `layer()`.
- Дорогие вещи в шейдере (лишние вызовы `sdf()`) ограничивай областью у края.

## 7. Бэклог (по приоритету)

0. **Регресс-проверка фризов.** Причина фризов найдена и исправлена: планировщик (`src/core/scheduler.js`) запрашивал `requestAnimationFrame` дважды, когда задача добавлялась во время кадра, и число вызовов росло каждый кадр. После каждого изменения анимаций или рендера прогоняй замер, `idleFlushes` после отпускания должен быть 0. Замер: `CDP_PORT=9333 node tools/drag-bench.mjs "http://127.0.0.1:8123/demo/index.html" ".lg-slider"` (также `.drag`, `.lg-btn`, `.lg-toggle`). Смотри `avg`/`p95`/`max` кадра, цель — 16.6/20. Подозреваемые:
   - переразмеривание canvas каждый кадр, пока меняется деформация (`pad` в `Glass._render`);
   - `getComputedStyle`/`getBoundingClientRect` в обработчиках движения (`controls.js`);
   - лишние перерисовки всех элементов, хотя двигается один;
   - `setPointerCapture` и частота `pointermove`.
   Профилируй через CDP `Profiler.start`/`Tracing`.
0.1. **Лупа (magnifier) при зажатии.** Первая версия уже есть в `Selector` (`controls.js`): Clear-линза поверх таббара и сегментов, под ней клон ряда в выбранном стиле; эталонное видео — `reference/shots/tabbar-lens.mp4`, браузерный двойник — `demo/tabbar.html` (та же раскладка 402×874), покадровая съёмка — `tools/press-shots.mjs`. Замер iOS 27: линза из того же материала, что бар (матовая, без радуги), ~118×72 pt при вкладке 88×54 (×1,22 / ×1,33), выходит за бар сверху и снизу; иконка под ней ×1,25–1,33; сам бар с содержимым растёт ×1,03; появление ~0,15 с. Геометрия бара iOS 27: высота 62 pt (border-box), вкладки с отступом 10 pt от концов, капсула выбора шире вкладки на 6 pt с каждой стороны. Доработать: лупа выше бара, светлый ободок, искажение иконок у краёв линзы, такая же лупа у слайдера и тоггла. В iOS 27 при зажатии таббара, сегментов, ручки слайдера или тоггла поверх появляется отдельная стеклянная линза: она увеличивает и преломляет всё под собой (иконки, текст, трек), растягивается по направлению движения, на отпускании пружинит и исчезает. Посмотри на симуляторе: App Store (нижний таббар — зажать и вести пальцем), Music, Safari (адресная строка, нижняя панель), Сообщения, Телефон, Настройки (тогглы и слайдеры), Пункт управления.
   - Снимай видео: `xcrun simctl io booted recordVideo out/appstore-tab.mp4`, жесты мышью в окне симулятора; кадры — `ffmpeg -i out/appstore-tab.mp4 -vf fps=60 out/f%04d.png`.
   - Измерь: размер линзы относительно элемента, увеличение (насколько крупнее иконки под ней), задержку появления, кривую пружины, растяжение при быстром движении.
   - Реализуй как отдельный компонент (`GlassLens`). Важно: линза должна преломлять **DOM-содержимое под собой** (иконки, подписи), а не только фон. Варианты: рисовать иконки и текст контрола во второй слой-текстуру; либо клонировать содержимое контрола в масштабированный слой внутри маски линзы (`clip-path` суперэллипсом + CSS-transform scale) плюс стеклянный ободок поверх.
0.2. **Пресеты системных приложений.** Стекло немного отличается: App Store, Music, Safari, Сообщения, Телефон, Фото, Настройки, Пункт управления, Центр уведомлений, клавиатура. Сними каждый экран со стеклом на светлом и тёмном фоне. Опиши параметры (блюр, тон, линза, ободок, тень, tint) и заведи именованные пресеты в `presets.js` (например `appstore-tabbar`, `music-miniplayer`, `safari-toolbar`). Найди общий базовый баланс, а различия вынеси в пресеты.
0.3. **Safari отдельно.** Разбери нижнюю панель и адресную строку Safari на iOS 27 (компактный и развёрнутый вид, при скролле она сжимается и меняет прозрачность, реакция на светлый и тёмный контент). Повтори как пресет `safari` и отдельную демо-страницу с похожей панелью. Проверь, как наша библиотека выглядит **внутри** iOS Safari (симулятор) и macOS Safari: dpr 3, скролл, тапы, `touch-action`.
1. **Regular: адаптивный тон.** Сними Regular на нескольких однотонных фонах и на половине белого/половине чёрного фона. Найди, как тон зависит от средней яркости под стеклом. Реализуй через уменьшенный (mip) слой фона.
2. **Regular: проверить линзу** на сетке тонких линий (резкий фон) — совпадает ли с Clear.
3. **Блюр как функция размера:** замерь на фоне со ступенькой (чёрно-белая граница) для размеров 36…260 pt и выведи закон.
4. **Ободок и блики:** снять профиль яркости у края на однотонных фонах в зависимости от угла нормали и повторить в шейдере (сейчас ободок из Figma).
5. **Тёмная тема Regular:** у крупных форм тон немонотонный — проверь, что LUT это повторяет, и сверь `glass-*-d1`.
6. **Tint и Prominent** (`glassProminent`, `.tint(.blue)`): сейчас на значениях из Figma.
7. **Контролы:** размеры, отступы, ручки слайдера и тоггла при нажатии (стекло-линза), сегменты, таббар — против `controls-*`, `tabbar-*`, `buttons-*`.
8. **Анимации и жесты** против видео с симулятора: снимать `xcrun simctl io booted recordVideo out/x.mp4`, жесты делать через приложение-эталон.
9. **Firefox:** установить и проверить WebGL2-путь и CSS-фолбэк.
10. **macOS 27:** собрать аналогичное эталонное приложение под macOS и сравнить материалы.
11. Обновлять `README.md`, когда меняется API или параметры.

## 8. Чего не делать

- Не подгонять «на глаз» без цифр.
- Не менять несколько вещей за один цикл.
- Не удалять эталоны; новые класть рядом с понятными именами.
- Не коммитить `out/`.
- Не останавливаться до 12:00 МСК.

### Toggle / segmented press (reference/shots/toggle-seg.mp4, demo/controls.html)
- Native geometry (pt): toggle 64×28 at x=24/128, y=221.3; segmented 354×32 at y=278, pill inset 2 pt, 28 pt tall.
- Held segment: same clear, untinted, unblurred lens as a held knob (variant `knob`), ×1.23 wide, ×1.56 tall; labels underneath keep their size (magnify 1).
- Remaining: browser lens shows brighter vertical rims at the capsule ends than iOS; iOS rim is fainter with a slight colour fringe on the top edge.
- Segment fit (f232 vs browser, lens region MAE): rest 11.4 → 8.8 after pill inset (W/n − 4 wide, 2 pt inset) and label 1 pt up; held 34.9 → 29.5 → 24.4 (lens `zoom 0.03, dy -2`) after an outward rim band (`refraction:-70, lens {aMax 6, b0 12}`) and a 2 pt label lift. Inside the lens iOS shows the background ~2 pt lower and ~2.5% wider than the browser does; not modelled yet.
- Toggle fit (f130 vs `press-shots` `<prefix>hold.png`, region 320,600,220×200 px): rest 10.9 → 7.3 after `#t2` left 124.7 pt; held 17.1 → 14.2 with knobAspect 1.15 (x1.55 wide / x1.78 tall) and lens `{aMax 4, b0 10, dy 2}`. Stretched capsules now keep radius = min(w,h)/2. Remaining: iOS held knob has darker edge shading and white glints top-right/left that the browser lens lacks.
- `press-shots.mjs` also writes `<prefix>hold.png` (settled, just before release); use it rather than a frame index, frame timing varies with screenshot latency.
- Toggle off-track (light): iOS 27 darkens the backdrop uniformly by ~22% (fits `rgba(0,0,0,.22)` on white, grey and teal; `rgba(120,120,128,.16)` does not). Under the held lens the track shows lighter (`.1`). Rest MAE 7.3 → 6.2. Dark mode not measured yet.
- Dark controls (reference/shots/toggle-seg-dark.mp4, `DARK=1 SCREEN=controls`): toggle off-track lightens, ≈`rgba(240,240,245,.27)`; segmented track ≈`rgba(120,120,128,.22)`, selected pill ≈`rgba(255,255,255,.25)` (was opaque #636366), labels white. MAE dark: toggle rest 12.7 → 5.4, held 22.3 → 18.0; segments rest 15.5 → 5.8, held 14.3 → 12.3. Remaining: held knob/segment lens in dark refracts much more strongly at the rim than ours.
- Toggle held lens refit on settled pre-drag frames (light f130, dark f150 of the dark video; f155 there is already mid-drag). Lens `{aMax:18,b0:6,dy:2}` (narrow, strong rim: the bottom black line wraps along the rim like iOS), darkened edge via an explicit `inner` multiply 0.7 / blur 6 (measured materials now honour an explicit `inner` override), `knobAspect: 1` (was 1.15: our lens was ~4 pt too tall). Held MAE light 14.5 → 13.5, dark 15.5 → 14.4; blurred (σ=4) MAE light 10.3 → 8.9. Added top/bottom white highlights made it worse; iOS glints are localized refractions of stripes, not a band.
- Segment held lens (light/dark f250): rim `{aMax:10,b0:8}` + inner multiply 0.7 / blur 10. Like iOS, the top band now folds in the text row above the control and the ends are darker. MAE is flat (11.8 → 11.95 light; sharp misaligned features dominate), chosen on direct overlay. Still missing: iOS compresses that band harder and adds RGB fringes only at top/bottom (global `lensDispersion` puts rainbow on the whole rim — worse).
- Measured-lens dispersion (`lensDispersion`) now splits only the rim term and scales with n.y² (iOS fringes are on top/bottom rims only, interior lines stay clean). Segments use 0.6: held MAE light 11.95 → 11.8. Lens exponent is configurable as `lens.pow` (default 3).
- Slider held knob (slider.mp4 is 588×1280: capture with `press-shots ... 0 402 874 1.46269`; rest f301, settled hold f325 at 20 fps): same lens/inner as the toggle. Blurred (σ=2) MAE 7.9 → 7.6; the bottom black line now wraps as a thin loop like iOS.
- Knob outline: iOS 27 draws no stroke around the held slider/toggle knob (light and dark). Removing the `#cccccc` 0.5 px stroke lowered held MAE in all four cases: slider light 15.1 → 14.7, slider dark 14.6 → 13.7, toggle light 13.4 → 13.0, toggle dark 13.5 → 13.1; resting values unchanged. Dark slider reference: `reference/shots/slider-dark.mp4` (1206×2622, at 20 fps rest f080, settled hold f115).
- Dark-mode held knob: iOS 27 dims the upper interior of the lens (~15 % at the top, fading down). Added as a second inner multiply `[0.88] offset [0,18] blur 10`, picked on press from `.lg-dark` (`knobLook` in `controls.js`; skipped if the caller passes `glass.inner`). Held MAE: slider dark 13.7 → 13.2, toggle dark 13.1 → 12.5; light unchanged (it made light worse, so light keeps only the edge band). The lens law itself is at a flat optimum (grid in `out/grid-sld.txt`: aMax 14–24, b0 6–12, pow 2–3 all within ±0.4).
- Buttons: `demo/buttons.html` is the browser twin of `SCREEN=buttons` (layout measured from `buttons-*-d0.png`). `tools/btn-compare.sh "<query>" <tag>` writes `out/btn-<tag>.png` (iOS | browser | difference ×4 | 50 % blend) and per-button MAE. Found by overlay: (1) horizontal bars above/below the label on Prominent/Glass were the generic specular `glare` of the `small` material, iOS has none → `glare: 0` (Prominent 19.4 → 16.9, Glass 10.3 → 9.6); (2) a `GlassGroup` whose parent is `<body>` painted its canvases under a positioned backdrop sibling (negative z-index), so the pencil/eraser pair was invisible (41 → 12.7) — give the group a positioned parent with `z-index:0`.
- Glass over glass (z-order): glass jobs are drawn in document order into an atlas FBO (`GLRenderer.atlas`, blitted to the shared canvas). A glass whose canvas rect overlaps glass painted earlier in the same frame gets its backdrop from `GLRenderer.compose()`: the page backdrop plus those finished glass (`PLACE` shader), blurred with its own sigma, so it refracts the glass under it. `tick()` redraws every glass overlapping a redrawn one. Test page: `demo/stack.html`. DOM text under glass is not captured (browsers do not expose page pixels to WebGL); draw such content into the backdrop canvas.
- Page content under glass: `setBackdrop(bg, { content: el })` rasterises `el`'s subtree through SVG `<foreignObject>` (`src/render/domlayer.js`; untainted in Chrome, macOS Safari and iOS Safari, verified) on DOM changes only (~7 ms for the playground). It is blurred per sigma in its own coordinates (`GLRenderer.contentLayer`) and composited in `sampleAt`, so scrolling costs no re-blur. Limits: web fonts, `::before/::after` and external CSS `url()` images are not reproduced; `el` must be a containing block for absolutely positioned children. Test: `demo/stack.html` (`?content=0` to compare).
- Glass over text: `SCREEN=text` (reference/ios-app) ↔ `demo/text.html`; refs `reference/shots/text-d0.png` / `text-d1.png`. Regions (3x px, x y w h): circle 90 180 360 360, regular capsule 72 750 1062 192, clear capsule 72 1080 1062 192, regular rect 72 1410 1062 450, clear rect 72 1980 1062 450. A plain-colour CSS backdrop (no image) now renders (it used to draw no glass at all).
- Clear lens `edgeBlur: [pt, exp]` (MEASURED.clear): iOS averages the compressed backdrop at the rim (edge profiles across text: native dips are ~half as deep and twice as wide). 5 taps along the normal, width `pt * (1 - e/b)^exp`. [4, 2] fitted on pattern + text; knob lens keeps none.
- Probe twin `demo/probe.html?layout=A&var=clear&dark=0&bg=lv` mirrors SCREEN=probe. New probe bgs: `lv`/`lh` (1px lines every 8 pt), `lp` (step 25 px, all sub-pixel phases), flats k0..k255 in 32 steps. `tools/probe/lsf.py <layout> <var> <dark> [lv|lh]` prints line depth/tone vs distance from the edge, iOS vs web.
- Finding: Clear is out = 32 + 0.88*in and clips to 255 from ~232 (224→246, 240→255). The old 5-point LUT could not show this; thin lines under iOS Clear look faint because of this clip, not because of extra blur. Tone LUTs now take 9 points (`lut9` in glass.js). Regular flats are measured too (A-regular-d*-k*.png), but the Regular LUT is still the content-refit one.

### Scripted native gestures (tools/simdrag.swift, tools/knobtrack.py, tools/gesture.mjs)
- `swiftc -O tools/simdrag.swift -o /tmp/simdrag`; `/tmp/simdrag 657 197 1 x0 y0 [hold ms | x y ms]...` posts CGEvent mouse = touch on the Simulator device (window at 630,117 → device pt 0,0 at screen 657,197, scale 1; check with `osascript ... get {position,size} of front window`). The first click after activating may only focus the window: send a throwaway tap first.
- Record: `xcrun simctl io <udid> recordVideo -f --codec h264 out.mp4` (VFR, stop with SIGINT); log `time.time()` per gesture step to map events (video t ≈ event − rec start + 0.15 s).
- `tools/knobtrack.py video y0 y1 refA_t refB_t [skip_y0 skip_y1 t0 t1]`: bbox (pt) of what differs from both reference frames per frame.
- Browser replay: `CDP_PORT=9333 node tools/gesture.mjs <url> <selector> '[x0,y0,"hold",600,x,y,ms,...]'` logs per frame t, centre x, deform sx sy x y scale opacity of Glasses inside the selector (`Glass.all`).
- Slider (out/stop/slider.mp4): held lens 57.3×38 pt; no rubber-band lean past the ends (lens pinned, travel centre 36.4..366.3 pt). Squash with the leading edge kept in place when the knob stops (wall or finger stop): ~200 pt/s → −5.2% w / +5.3% h peaking ~0.2 s after the stop, back by 0.4 s, +0.7% rebound; starting to move stretches +5.8% w / −6% h ~0.2 s after the start, decaying while moving. Modelled as Jelly `inertia {k .003, period 1.08, zeta .6}` (impulse-driven spring on the knob's own clamped velocity).
- Tab bar (out/stop/tab2.mp4, bar rest 790.7..853 pt): press → lens to ~67 pt tall by 0.1 s (plateau), then a pop: height peaks 83 pt at ~0.48 s and settles to 73.7 pt (held) by ~0.85 s, symmetric about the bar centre, no undershoot. Quick tap (100 ms) → no pop. During a drag the lens is lower (~68 pt); ~0.45 s after the finger stops it pops again to ~79 pt, then 74.
- Toggle (out/stop/tog.mp4, crop frames to separate lens from the green track — the bbox merges them): dragged ~43 pt past either end the held lens follows the finger ~7 pt beyond the end, same 58–59 pt width (no stretch). Browser: knob Jelly pullMax 10, pullShift 1, pullStretch 0 → held 145.0..203.9 vs iOS ~146..204, left 109.2..168.8 vs 109.5..167.5.
- Segmented (out/stop/seg.mp4, press Two → drag to Three → 42 pt past the end): held 139×45 pt; ~+4% wide while moving; after it stops squashes to 131.3×47.7 (~0.2 s after the lens stops, which lags the finger ~0.15 s), right edge pinned; past the end it follows the finger to 258..397.7 with no stretch. Browser now: 139×45, squash 131.3×47.5, past end 258.8..397.7 (Jelly inertia k .0038, pullMax 13, pullShift 1, pullStretch 0).
- Tab bar drag (out/stop/tab3.mp4): pressing any tab glides the lens to it and it can be dragged from there (browser previously only dragged from the selected tab). Held lens 113×73.7 pt (width from the chord of the cap above the bar, rows 780..790; knobtrack needs an even crop height in px). Dragged to the screen edge the lens overhangs the bar end: right ~285..399.5, left ~0.3..113; it pops again when it stops. Native rest bar 19.3..382.3 pt (demo/tabbar.html left/right 19.5).
- Glass button (out/stop/btn.mp4, press Glass, finger 100 then 300 pt to the right, back): held 99×60 pt; 100 pt → 101×58.7, centre +2.4; 300 pt → 107×54.7, centre +8.4 (no saturation); back → 99×60. Browser (settled, element bbox): pullMax 1e4, pullShift .057, pullStretch .025, pullCross 1.9 → 100 pt: 100.6×58.3, centre +3.0; 300 pt: 108.0×54.2, centre +8.1. Read settled values (sort by width), gesture.mjs timing drifts behind the script.
- Prominent (btn2.mp4) and circle (btn3.mp4, use crop 284..378, smaller crops cut the held lens): held 135×58 / 75×73.7; finger 100 pt: 137.7×57.3 / 76.7×72; 300 pt: 147×53.3 (+11.3) / 80×69 (+4.8). Browser now: Prominent 135×58, 137.8×56.1, 147.8×52.4 (+10.9); circle 73.9², 75.2×72, 80.4×68 (+5.8); Glass 98.5×60.5, 100.4×58.7, 107.4×55 (+8.1). Press scale 1+16.5/width (Prominent 1.184 × aspect 0.974), lean ∝ width, stretch ∝ width^0.4.
- Dark theme buttons (btnd.mp4, btnd2.mp4): sizes identical to light within 0.7 pt (Glass 101×58.7 / 107.3×54.7; Prominent 134.7×57.7, 137.7×56.3, 146×52.3; circle 75×72.3, 76×72.3, 80.3×67). Pencil/eraser (plain .glassEffect, not interactive) do not react to touch at all.
- simctl recordVideo only writes frames when the screen changes: a 0.067 s file means nothing on screen changed during the gesture. Back-to-back simdrag gestures can be dropped; send a throwaway tap (e.g. 300 700) before each.
- Hover (macOS 26.6 host, reference/ios-app/build-mac.sh, tools/mousemove.swift): cursor resting over .glass / .glassProminent / circle buttons changes no pixels (diff max 0 at 0.15 s and 1 s). Mouse press on macOS only highlights inside the button rect (no lens growth like iOS touch). The library has no hover effect, matching this. Not checked on macOS 27.
- Regular tone/blur from probes (reference/probe/gen_ambient.py: level-A backdrop with a 0.4×size level-B square under each glass; shots A-regular-d*-a*b*.png). The centre mixes with the surroundings: light fits a linear-light Gaussian with σ ≈ 12–13 pt at every size (rms 3–6), dark fits an sRGB Gaussian σ 10.5 (40 pt) … 21 (180 pt). The old content-refit LUT (k0 → 193 for small glass) was compensating a far too small blur (σ 1 pt below 90 pt). Now: 9-point flats as LUT, BLUR_REGULAR [12,90,.025,13.5], BLUR_REGULAR_DARK [11,60,.083,21], small→large tone blend over 60…120 pt. Remaining: blur runs in sRGB, so light small glass on a bright surround mixes less than iOS (a0b255 centre 163 vs 204); dark small glass mixes more (a255b0 162 vs 121).
- Tried averaging the Regular blur in linear light (shader gamma 2.2 for small light glass, sRGB from 120 pt, large σ up to 18.5). Ambient probe centres then match iOS within ~8 levels (was up to 41), but content gets worse: Glass button on pattern MAE 5.49 → 8.39 (gamma 1.5: 6.78, 1.2: 6.02), text regular capsule 8.88 → 9.23 (1.2–1.5: 8.25). So iOS is not a plain linear-light Gaussian; the probe mismatch on bright surrounds stays open. Reverted, sRGB averaging kept.
- Tab bar hold (out/stop/tab3.mp4): the system TabView bar itself stays put (edges unchanged while the lens is held), so the bar has no jelly. The lens shows the page directly (backdrop lines nearly sharp, bar-like tint 241,178,190 vs bar 251,178,186, narrow refracting rim), not the frosted bar under it: Glass option `isolate` skips lower glass in compose().
- Tab bar lens magnification (iOS held frame out/stop/tab3.mp4 at 2.9 s): Radio label 77 px at rest → 95 px under the lens (×1.234). Browser at magnify 1.25 gave 98 px; magnify 1.21 gives 95 px. Icon glyph differs from the SF Symbol, so its width is not comparable.
- Tab bar lens interior (matched press on Radio: iOS out/stop/tab3.mp4 2.8 s vs press-shots `#tabs > button:nth-of-type(3)` frame 6): magnified label 95 px both, centre 735.5 vs 731.5 px. Lens-region MAE (x 560..940, y 110..300 of the bar crop) 29.5 with blur 1.5 + zoom 0.03; blur 0.5 → 32.4, zoom 0 → 33.8, wider rim (aMax 16, b 10) → 34.4, tone ×0.94 → 31.2, sat 0.7 → 29.5. iOS shows the mirrored "0123456789" under the lens crisp and at bar scale, plus a black line squeezed into a thin loop along the lens bottom; ours shows it blurred and magnified. Glass option `tone` overrides the measured 9-point tone for experiments.
- Tab bar on flats (probe-a0b0/a128b128/a255b255): system bar tone = Regular small LUT (133/195/253 vs ours 132/196/253). On a saturated backdrop (probe-cb, blue 0,0,200) iOS darkens the 2 px outside the edge only to 184/173 (top) and 165/113 (left); our outside linear-burn rim divided by luminance (0.057 for blue) and went fully black. Now divides by the max channel: 187/176 and 171/129. Buttons MAE light glass 5.49→5.51, prom 16.87→16.75, plus 7.63→7.43, pair 6.92→6.7; dark 7.71→7.37, 18.36→17.72, 8.24→7.52, 10.08→9.29.
- Tab bar selection capsule, light (flats + ramp probe-B-x): iOS capsule = 1.089·bar − 35.8 levels (96/166/230 over bar 121/185/244), i.e. darker with more contrast; a translucent grey background cannot do that (slope < 1). Now `backdrop-filter: brightness(.798) contrast(1.423)` on .lg-tabpill: 96/169/233 vs iOS 96/166/230, ramp 113 vs 113. Tab bar pattern MAE 17.42 → 15.35. Dark capsule unchanged (not measured yet).
- Tab bar dark: GlassTabBar never passed `scheme` to its bar and lens Glass, so in dark mode the bar rendered the light tone (on black 132 vs iOS 25). Now passes o.scheme. Dark capsule = backdrop brightness(.764) contrast(1.167): 7/98/141/31 vs iOS 9/97/140/33 (black/grey/white/ramp). Tab bar dark pattern MAE 58.1 → 18.87.
- Tab bar item layout: label bbox measured on tabbar-pattern-d0 at y 2496–2518 px (iOS) vs 2507–2528 (browser, gap 3px). Now gap .8px + padding-bottom 3.2px → 2497–2519. MAE light 15.35 → 14.10, dark 18.87 → 17.86. iOS bar keeps horizontal detail ~12 pt under the top rim (mean |dx| ≈ 2.2) where the browser bar is fully blurred (≈ 0); not yet modelled.
- Tab bar demo icons redrawn from the iOS frame (SF Symbols house.fill, square.grid.2x2.fill, dot.radiowaves.left.and.right, magnifyingglass): ink bbox within 1–2 px and ink area within 4% of iOS on the white probe. Pattern MAE 14.10 → 12.66.
- Glass option `sharp: [rimBandPt, pow, sigmaPt, mixInside, mixAtRim]` mixes a lightly blurred backdrop (sigma) into the frosted one. Tab bar on probe-lv: iOS shows each 1 px line as a sharp ~4 px dip of 4 levels (251→247) over the wide blur; browser had none. `sharp: [20,2,0.5,0.13,0.13]` gives the same 4-level dip. Pattern MAE light 12.66 → 11.97, dark 17.86 → 16.85. Raising the rim weight matches iOS top-rim detail (2.2) but worsens MAE: on probe-lh iOS packs ~7 reflected lines into the top ~8 pt (spacing ~2.5 px) vs ~4 lines over 23.5 pt in the browser, so the bar rim lens law differs from LENS_REGULAR; not yet measured.
- Regular material `SHARP_REGULAR`: probe-lv shows the same sharp 1 px line dip under any Regular glass up to ~60 pt (light 4 levels, dark 13), broad 2-level dip at ~80 pt, none at >=84 pt. Light uses a 13% sharp mix (sigma 0.5 pt) fading 60 -> 84 pt: buttons MAE glass 5.51 -> 5.05, plus 7.43 -> 7.03. Dark is off: matching the 13-level dip (pre-tone mix 0.13 or post-tone high-pass 0.19) worsens dark buttons (plus 7.52 -> 8.05..9.08), so the dark mechanism is still unknown. Browser dips are ~2x wider than iOS (sigma 0.25 halves width but overshoots depth).
- Tab bar rim lens (reference/shots/tabbar-pattern-d0.png vs reference/backgrounds/pattern.png, row-wise correlation of high-passed rows): the top 13 pt of the bar shows the backdrop sharp (σ≈1 device px, gain ~0.2) sampled r(e) = 23·(1 − e/18.5)^3 pt further inward, which folds and mirrors the text just under the top edge (the reflected "LIQUID GLASS 0123456789"). The bottom rim has no such shift (A-y ramp: <1 pt beyond e = 2 pt), hence lens `bottom: 0` (`uLensB`). Light rest MAE 11.97 → 11.8, dark 16.85 → 17.18 (dark still lacks saturation on colour). Correction to the hold note above: in out/stop/tab3.mp4 the iOS bar scales up ~4% about its centre while the lens is held (left edge col ~52 → ~35 at 1024 px scale, top/bottom ±5 px), items and labels spread with it.
- Tab bar hold, bar + lens content (iOS out/stop/tab2.mp4 settled hold at press+1.3 s vs press-shots `<prefix>hold.png`; Browse/Search glyph centroids, Radio glyph/label bbox): bar grows x1.042 about its centre (Browse-Search 506.6 → 527.6 px), springs back with a small undershoot (504.7 px), follows a finger dragged to x=0 by ~2.9 pt (centre 725.6 px, distance 531.1). Browser: barJelly press 1.048 (the measured ratio, content transform), pullShift 1, pullStretch 0.5 → 528.2/736.6 and 530.1/727.6. Lens and ghost live inside the scaled bar, so lens press 1.131·1.03/1.042 = 1.118 and magnify 1.21/1.042 = 1.161. Under the lens iOS shows the rendered bar (its reflected rim text sharp), so the lens no longer isolates: blur 0, identity tone. Lens-region MAE 25.1 → 20.2; Radio glyph/label bbox within 1–2 px of iOS (ghost offset −3.5/−2.25 px). Still missing: strong lens rim refraction (bottom fold of the black line with colour fringe, bent vertical lines at the sides). `press-shots.mjs` prints `EVAL` (env) at the hold frame.
- Tab bar item layout (iOS rest frame out/stop/tab2.mp4, glyph bboxes): iOS bar spans 20.7…380.7 pt and the items sit at a 84.65 pt pitch (inset 10.7 pt), the demo bar was 19.5…382.5 with 10 pt insets and the SVG glyphs carried compensating offsets. Now `#tabs` 20.7/21.3 px, `_pad` 10.7, glyph dx home −1.7, radio +0.85, search +2.3 pt (rest icon bboxes within 1–2 px). Held: bar press 1.042 (= measured), lens press 1.164 (lens 556…910 vs iOS 556…913 px), ghost offset −1.5/−2.25 px. Rest MAE light 11.8 → 9.69, dark 17.18 → 15.39; held (press+1.3 s) bar region 12.05 → 10.5, lens region 20.2 → 19.2.
