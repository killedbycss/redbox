## Портреты на моделях

- [Фёдор Достоевский, 1876, Н. Досс](https://commons.wikimedia.org/wiki/File:Fyodor_Mikhailovich_Dostoyevsky_1876.jpg). Общественное достояние.
- [Elon Musk, Debbie Rowe, Royal Society, crop by Wcamp9](https://commons.wikimedia.org/wiki/File:Elon_Musk_Royal_Society_crop.jpg). Фотография и её обработка в барельефе доступны по [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Для модели использованы регистрация по чертам лица, цветовая коррекция и плавная маска по глубине. Производная текстура доступна по той же лицензии CC BY-SA 3.0.

В папке хранятся исходные JPEG. Проекцию на сетку определяет `src/portrait-registration.js`. Ранее использовавшиеся фотобарельефы отключены.

## Общая текстура

Для Астера, Цоя, Кодзимы, Пастернака и Сократа используется сгенерированный атлас `skin-atlas.jpg` размером 1536 × 1024. По три ячейки в ряду. Нижняя правая ячейка не используется. Это художественная реконструкция. Расположение глаз, носа и губ задано в `landmarks` в пикселях исходного атласа и координатах головы. Отдельные оправы, волосы и бороды остаются объёмными.

## Визуальные ориентиры для формы

Для следующих пяти бюстов фотографии служили для сравнения пропорций и силуэтов. В сборку они не входят.

- [Виктор Цой, Игорь Мухин, 1986](https://commons.wikimedia.org/wiki/File:Victor_Tsoi_1986.jpg) и [портрет сухой кистью, 2014](https://commons.wikimedia.org/wiki/File:Dry_brush_portrait_of_Viktor_Tsoi_by_SD_(2014).jpg)
- [Ари Астер, Канны, 2025](https://commons.wikimedia.org/wiki/File:Ari_Aster_at_the_2025_Cannes_Film_Festival_02_(cropped).jpg)
- [Хидео Кодзима, 2025](https://commons.wikimedia.org/wiki/File:Hideo_Kojima_-_LCG25_-_1226_02_(cropped_2).jpg)
- [Борис Пастернак, 1958](https://commons.wikimedia.org/wiki/File:Boris_Pasternak_1958b.jpg)
- [Скульптурный портрет Сократа из Лувра](https://commons.wikimedia.org/wiki/File:Socrates_Louvre.jpg)
