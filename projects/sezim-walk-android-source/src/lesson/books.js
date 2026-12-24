// «Алматыкітап» баспасының оқулықтары — баспаның өз сайтындағы ашық «Онлайн оқу» PDF-тері (almatykitap.kz/upload/files/…).
// Біз мәтінді көшірмейміз: «Кітапты ашу» батырмасы баспаның файлын дәл сол бетте жаңа терезеде ашады.
// Барлық PDF-те кітаптағы бет нөмірі = PDF беті (тексерілді 2026-11-23, PyMuPDF).
const PDF = (f) => `https://almatykitap.kz/upload/files/${f}`
const CAT = (s) => `https://almatykitap.kz/catalog/${s}/`

export const BOOKS = {
  'ak-ds1': { grade: 1, title: 'Цифрлық сауаттылық. 1-сынып мұғалімдеріне арналған әдістемелік нұсқау', authors: 'Р.А. Қадырқұлов, Н.К. Беристемова', year: 2023, teacher: true, pdf: PDF('45042_496312_10.pdf'), product: CAT('cifrly-sauattyly-1-synyp-26637') },
  'ak-ds2': { grade: 2, title: 'Цифрлық сауаттылық. 2-сынып мұғалімдеріне арналған әдістемелік нұсқау', authors: 'Р.А. Қадырқұлов, Н.Қ. Беристемова', year: 2023, teacher: true, pdf: PDF('52981_509339_10.pdf'), product: CAT('cifrly-sauattyly-2-synyp-26638') },
  'ak-ds3': { grade: 3, title: 'Цифрлық сауаттылық. 3-сынып оқушыларына арналған оқулық', authors: 'Алматыкітап', year: 2023, pdf: PDF('94436_407786_12.pdf'), product: CAT('cifrly-sauattyly-21805') },
  'ak-inf5': { grade: 5, title: 'Информатика. 5-сынып оқушыларына арналған оқулық', authors: 'Р.А. Қадырқұлов, Г.К. Нұрмұханбетова', year: 2020, pdf: PDF('85621_652995_11.pdf'), product: CAT('informatika-5-synyp-oushylaryna-arnalan-ouly-15926') },
  'ak-inf6': { grade: 6, title: 'Информатика. 6-сынып оқушыларына арналған оқулық', authors: 'Р.А. Қадырқұлов, Г.К. Нұрмұханбетова', year: 2020, pdf: PDF('93688_63162_11.pdf'), product: CAT('informatika-6-synyp-oushylaryna-arnalan-ouly-15928') },
  'ak-inf7': { grade: 7, title: 'Информатика. 7-сынып', authors: 'Р.А. Қадырқұлов, А. Рысқұлбекова, Г.К. Нұрмұханбетова', year: 2021, pdf: PDF('28361_87727_16.pdf'), product: CAT('informatika-7-synyp-21807') },
  'ak-inf8': { grade: 8, title: 'Информатика. 8-сынып', authors: 'Р.А. Қадырқұлов, А. Рысқұлбекова, Г.К. Нұрмұханбетова', year: 2023, pdf: PDF('23002_364284_16.pdf'), product: CAT('informatika-8-synyp-21809') },
  'ak-inf9': { grade: 9, title: 'Информатика. 9-сынып оқушыларына арналған оқулық', authors: 'Р.А. Қадырқұлов, Г.К. Нұрмұханбетова', year: 2019, pdf: PDF('56497_809153_16.pdf'), product: CAT('informatika-9-synyp-oushylaryna-arnalan-ouly-16009') },
  'ak-inf10': { grade: 10, title: 'Информатика. 10-сынып (жаратылыстану-математика бағыты)', authors: 'Р.А. Қадырқұлов, Г.К. Нұрмұханбетова', year: 2019, pdf: PDF('28065_877458_17.pdf'), product: CAT('informatika-10-synyp-oushylaryna-arnalan-ouly-16020') },
  'ak-inf11': { grade: 11, title: 'Информатика. 11-сынып (жаратылыстану-математика бағыты)', authors: 'В.Г. Архипова, Р.Г. Амдамова, Н.К. Беристемова, К.Б. Кадыракунов', year: 2020, pdf: PDF('99005_571967_15.pdf'), product: CAT('informatika-11-synyp-oushylaryna-arnalan-ouly-15930') },
}

// Сабақтағы сілтемеден («6–7-тақырып, 21–28-беттер») бірінші бетті табу
export const firstPage = (ref = '') => { const m = ref.match(/(\d+)\s*[–-]?\s*\d*\s*-?бет/); return m ? +m[1] : null }
export const bookUrl = (bookId, page) => { const b = BOOKS[bookId]; return b ? b.pdf + (page ? `#page=${page}` : '') : null }
