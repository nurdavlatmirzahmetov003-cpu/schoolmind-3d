# Үш серіктің фото көрінісі

Сайтқа арнайы біртұтас фото триптих built-in `imagegen` құралымен жасалды. Үш бөлік: оқу үстелі, тынығу бұрышы және қозғалысқа арналған құралдар. Бұл — жасанды жолмен жасалған фотокөрініс; нақты адамның фотосы қолданылмайды.

Жобадағы файл: `public/images/three-companions-editorial.png`. Қойындылар мен бүйір панельдер осы бір суретті CSS арқылы әр бөлігінен көрсетеді. Түпнұсқа генерация файлы сақталды; өңделіп үстінен жазылған жоқ.

## Қолданылған нақты prompt

```
Use case: photorealistic-natural. Asset type: one wide editorial photographic triptych for a Kazakh student wellbeing and learning website; a single master image used as a three-column visual strip. Create three equal-width vertical photographic panels in one wide 3:1 image, with perfectly straight vertical divisions at exactly one-third and two-thirds; no gap or frame. Panel LEFT: a welcoming modern study desk in lavender and warm ivory tones, open blank notebook, pencil, simple pastel geometric solid models cube sphere cone, small desk lamp and soft sunlight. Panel CENTER: a calm inviting lounge nook with sage green linen cushion, small cup of herbal tea, plant leaves and peaceful warm light; no person. Panel RIGHT: an inviting healthy movement still-life with peach colored exercise mat, clean neutral sneakers, a reusable water bottle and a small bowl of colorful fruit; fresh daylight. The three panels must share sophisticated editorial magazine photography, real tactile materials, softly blurred background, bright natural light, restrained premium palette, generous breathing room, main objects centered within each panel and placed in the middle vertically so they remain visible behind UI labels near bottom. This is a single composed brand photo asset, not a website screenshot. No people, no text, no letters, no logos, no watermark, no tiny collage inserts. Photographic realism; no illustration.
```

Түс пен қозғалыс: оқу — күлгін, қолдау — жасыл, салауат — шабдалы реңкі. Фото карточкалар, қалқып тұратын белгілер, хаттың біртіндеп пайда болуы, эмодзи реакциясы және күту индикаторы бар. Қозғалысты азайту баптауы мен жүйелік `prefers-reduced-motion` ескеріледі.
