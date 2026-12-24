// Қазақша күн мен уақыт (браузерде kk-KZ локалі болмауы мүмкін, сондықтан өзіміз жазамыз)
export const KK_WEEKDAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі']
export const KK_WD_SHORT = ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн']
export const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан']
const pad = (n) => String(n).padStart(2, '0')

export const kkDate = (d = new Date()) => { d = new Date(d); return `${d.getDate()} ${KK_MONTHS[d.getMonth()]}` }
export const kkDateLong = (d = new Date()) => { d = new Date(d); return `${d.getDate()} ${KK_MONTHS[d.getMonth()]}, ${KK_WEEKDAYS[d.getDay()]}` }
export const kkDateFull = (d = new Date()) => { d = new Date(d); return `${d.getDate()} ${KK_MONTHS[d.getMonth()]} ${d.getFullYear()} ж.` }
export const kkTime = (d = new Date()) => { d = new Date(d); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
export const kkDateTime = (d = new Date()) => `${kkDate(d)}, ${kkTime(d)}`
