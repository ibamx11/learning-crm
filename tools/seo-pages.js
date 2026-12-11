// Builds the search-engine content of the site: the static text of the landing page inside index.html
// (so robots see it without running JavaScript) and one page per search topic in Russian and Uzbek.
// Run after changing texts or prices:  node tools/seo-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SITE = 'https://darsbox.vercel.app';
const PLANS = [{ ru: 'Пробный', uz: 'Sinov', price: 0, limit: 30, days: 14 }, { ru: 'Старт', uz: 'Start', price: 199000, limit: 100 }, { ru: 'Про', uz: 'Pro', price: 399000, limit: 0 }];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const UI = {
  ru: { start: 'Начать бесплатно', demo: 'Смотреть демо', home: 'Главная', price: 'Тарифы', faq: 'Вопросы', more: 'Читайте также', free: 'бесплатно', perM: 'сум / мес', lim: n => `до ${n} учеников`, nolim: 'без лимита учеников', days: d => `${d} дней, все функции`, final: 'Попробуйте 14 дней бесплатно', finalP: 'Регистрация за 1 минуту, карта не нужна. Все данные сохраняются после пробного периода.', other: 'O‘zbekcha', privacy: 'Политика конфиденциальности', how: 'Как начать', steps: ['Зарегистрируйтесь по email — меньше минуты.', 'Добавьте группы и учеников вручную или импортом из Excel.', 'Отмечайте уроки и принимайте оплаты — долги и отчёты считаются сами.'] },
  uz: { start: 'Bepul boshlash', demo: 'Demoni ko‘rish', home: 'Bosh sahifa', price: 'Tariflar', faq: 'Savollar', more: 'Shuningdek o‘qing', free: 'bepul', perM: 'so‘m / oy', lim: n => `${n} tagacha o‘quvchi`, nolim: 'o‘quvchilar soni cheklanmagan', days: d => `${d} kun, barcha funksiyalar`, final: '14 kun bepul sinab ko‘ring', finalP: '1 daqiqada ro‘yxatdan o‘tish, karta kerak emas. Sinov davridan keyin barcha ma’lumotlar saqlanadi.', other: 'Русский', privacy: 'Maxfiylik siyosati', how: 'Qanday boshlash kerak', steps: ['Email orqali ro‘yxatdan o‘ting — bir daqiqadan kam.', 'Guruhlar va o‘quvchilarni qo‘lda yoki Excel’dan import qilib qo‘shing.', 'Darslarni belgilang, to‘lovlarni qabul qiling — qarzlar va hisobotlar o‘zi hisoblanadi.'] },
};

// One entry per search topic; ru and uz are written separately, not translated word by word.
const PAGES = [
  { id: 'center', ru: { slug: 'crm-dlya-uchebnogo-centra', title: 'CRM для учебного центра в Узбекистане — учёт учеников, оплат и посещаемости | Darsbox', h1: 'CRM для учебного центра', desc: 'Darsbox — CRM для учебных центров и курсов в Узбекистане: ученики и группы, оплаты Click/Payme/Uzum, долги, посещаемость, скидки, уведомления родителям в Telegram. 14 дней бесплатно.', lead: 'Darsbox заменяет тетради, Excel и десяток чатов одним кабинетом. Владелец видит деньги и долги, администратор принимает оплаты, учитель отмечает урок с телефона, а родители получают уведомления в Telegram.',
      secs: [['Что умеет CRM для учебного центра', ['Ученики и группы: расписание по дням и времени, вместимость группы, учитель и цена.', 'Оплаты наличными, картой, Click, Payme и Uzum, квитанция в один клик.', 'Долги считаются автоматически по цене группы и скидке ученика.', 'Посещаемость: отметка урока за 10 секунд, история по каждому ученику.', 'Заявки: воронка от первого звонка до пробного урока и записи в группу.', 'Сотрудники с правами: менеджер, бухгалтер и учителя видят только свои разделы.']],
        ['Почему центры уходят с Excel', ['В таблице не видно, кто не оплатил в этом месяце, — приходится сверять вручную.', 'Родители узнают о пропусках в конце месяца, когда уже поздно.', 'У каждого сотрудника своя копия файла, и цифры не сходятся.', 'В Darsbox данные одни для всех, а отчёт по доходу и долгам готов в любой момент.']],
        ['Для кого подходит', ['Языковые школы и курсы IELTS, CEFR, SAT.', 'Центры подготовки к DTM и вступительным экзаменам.', 'IT-курсы, курсы математики, детские развивающие центры.', 'Один центр или сеть — тарифы зависят от числа учеников, а не сотрудников.']]],
      faq: [['Сколько стоит CRM для учебного центра?', 'Первые 14 дней бесплатно, до 30 учеников. Дальше тариф «Старт» за 199 000 сум в месяц до 100 учеников или «Про» за 399 000 сум без лимита.'], ['Нужно ли что-то устанавливать?', 'Нет. Darsbox работает в браузере на компьютере и телефоне, его можно добавить на главный экран как приложение.'], ['Можно перенести учеников из другой программы?', 'Да. Выгрузите таблицу из Excel или другой CRM и загрузите её через импорт — колонки распознаются автоматически.']] },
    uz: { slug: 'oquv-markazi-uchun-crm', title: 'O‘quv markazi uchun CRM — o‘quvchilar, to‘lovlar va davomat hisobi | Darsbox', h1: 'O‘quv markazi uchun CRM', desc: 'Darsbox — O‘zbekistondagi o‘quv markazlari va kurslar uchun CRM: o‘quvchilar va guruhlar, Click/Payme/Uzum to‘lovlari, qarzdorlar, davomat, chegirmalar, ota-onalarga Telegram xabarlari. 14 kun bepul.', lead: 'Darsbox daftar, Excel va o‘nlab chatlarni bitta kabinet bilan almashtiradi. Rahbar pul va qarzlarni ko‘radi, administrator to‘lov qabul qiladi, o‘qituvchi darsni telefondan belgilaydi, ota-onalar esa Telegram’da xabar oladi.',
      secs: [['O‘quv markazi CRM’i nimalarni qila oladi', ['O‘quvchilar va guruhlar: kun va vaqt bo‘yicha jadval, guruh sig‘imi, o‘qituvchi va narx.', 'Naqd, karta, Click, Payme va Uzum to‘lovlari, bir klikda kvitansiya.', 'Qarzlar guruh narxi va o‘quvchi chegirmasi bo‘yicha avtomatik hisoblanadi.', 'Davomat: darsni 10 soniyada belgilash, har bir o‘quvchi bo‘yicha tarix.', 'Arizalar: birinchi qo‘ng‘iroqdan sinov darsi va guruhga yozilishgacha.', 'Ruxsatli xodimlar: menejer, buxgalter va o‘qituvchilar faqat o‘z bo‘limlarini ko‘radi.']],
        ['Nega markazlar Excel’dan voz kechmoqda', ['Jadvalda bu oy kim to‘lamaganini ko‘rib bo‘lmaydi — qo‘lda solishtirish kerak.', 'Ota-onalar dars qoldirilganini oy oxirida, kech bo‘lganda biladi.', 'Har bir xodimda faylning o‘z nusxasi, raqamlar mos kelmaydi.', 'Darsbox’da ma’lumotlar hamma uchun bitta, daromad va qarzlar hisoboti istalgan vaqtda tayyor.']],
        ['Kimlar uchun mos', ['Til maktablari va IELTS, CEFR, SAT kurslari.', 'DTM va kirish imtihonlariga tayyorlov markazlari.', 'IT-kurslar, matematika kurslari, bolalar rivojlantirish markazlari.', 'Bitta markaz yoki filiallar tarmog‘i — tarif xodimlar soniga emas, o‘quvchilar soniga bog‘liq.']]],
      faq: [['O‘quv markazi uchun CRM qancha turadi?', 'Dastlabki 14 kun bepul, 30 tagacha o‘quvchi. Keyin «Start» tarifi oyiga 199 000 so‘m (100 tagacha o‘quvchi) yoki «Pro» 399 000 so‘m (cheklovsiz).'], ['Biror narsa o‘rnatish kerakmi?', 'Yo‘q. Darsbox kompyuter va telefonda brauzerda ishlaydi, uni ilova kabi bosh ekranga qo‘shish mumkin.'], ['Kabinet o‘zbek tilidami?', 'Hozircha kabinet interfeysi rus tilida, ota-onalarga Telegram xabarlari esa o‘zbek va rus tillarida boradi.']] } },

  { id: 'lang', ru: { slug: 'crm-dlya-yazykovoy-shkoly', title: 'CRM для языковой школы и курсов IELTS — группы, оплаты, пропуски | Darsbox', h1: 'CRM для языковой школы', desc: 'CRM для языковых школ и курсов английского, IELTS и CEFR в Узбекистане: группы по уровням, абонементы, долги, посещаемость, уведомления родителям в Telegram. 14 дней бесплатно.', lead: 'В языковой школе десятки групп разных уровней, утренние и вечерние смены, несколько учителей. Darsbox держит всё это в одном месте: кто в какой группе, кто оплатил месяц, кто пропускает уроки.',
      secs: [['Группы по уровням и расписание', ['Создайте группы Beginner, Elementary, IELTS 6.5+ со своей ценой, днями и временем занятий.', 'На главной видно расписание на сегодня и сколько мест осталось в каждой группе.', 'Перевод ученика в другую группу — одно поле в карточке.']],
        ['Оплаты и скидки', ['Цена месяца берётся из группы, долг считается сам.', 'Скидка ученику в процентах или суммой: брат и сестра, отличник, сотрудник.', 'Должники — отдельным списком, напоминание родителям — одной кнопкой в Telegram.']],
        ['Учителя и родители', ['Учитель входит под своим логином и видит только свои группы.', 'Отметка урока с телефона, опоздания и пропуски сразу уходят родителям.', 'Родитель может написать в бот, а ответ придёт из кабинета центра.', 'Ставка учителя — процент от оплат его групп, доход считается автоматически.']]],
      faq: [['Подходит ли для курсов IELTS и CEFR?', 'Да. Группы, уровни и цена задаются вами, поэтому подходит любой формат: общий английский, IELTS, CEFR, SAT, разговорные клубы.'], ['Видит ли учитель оплаты?', 'Нет, если вы не дали ему такое право. Учитель видит свои группы и отмечает уроки.'], ['Сколько стоит?', '14 дней бесплатно, затем 199 000 сум в месяц до 100 учеников или 399 000 сум без лимита.']] },
    uz: { slug: 'til-markazi-uchun-crm', title: 'Til markazi va IELTS kurslari uchun CRM — guruhlar, to‘lovlar, davomat | Darsbox', h1: 'Til markazi uchun CRM', desc: 'O‘zbekistondagi til markazlari, ingliz tili, IELTS va CEFR kurslari uchun CRM: darajalar bo‘yicha guruhlar, qarzdorlar, davomat, ota-onalarga Telegram xabarlari. 14 kun bepul.', lead: 'Til markazida turli darajadagi o‘nlab guruhlar, ertalabki va kechki smenalar, bir nechta o‘qituvchi bor. Darsbox bularning hammasini bir joyda saqlaydi: kim qaysi guruhda, kim oy uchun to‘ladi, kim darsni qoldiryapti.',
      secs: [['Darajalar bo‘yicha guruhlar va jadval', ['Beginner, Elementary, IELTS 6.5+ guruhlarini o‘z narxi, kunlari va vaqti bilan yarating.', 'Bosh sahifada bugungi jadval va har bir guruhda qancha joy qolgani ko‘rinadi.', 'O‘quvchini boshqa guruhga o‘tkazish — kartochkadagi bitta maydon.']],
        ['To‘lovlar va chegirmalar', ['Oylik narx guruhdan olinadi, qarz o‘zi hisoblanadi.', 'O‘quvchiga foiz yoki summa bilan chegirma: aka-uka, a’lochi, xodim farzandi.', 'Qarzdorlar — alohida ro‘yxatda, ota-onalarga eslatma — Telegram’da bitta tugma bilan.']],
        ['O‘qituvchilar va ota-onalar', ['O‘qituvchi o‘z logini bilan kiradi va faqat o‘z guruhlarini ko‘radi.', 'Darsni telefondan belgilash, kechikish va qoldirishlar darhol ota-onalarga boradi.', 'Ota-ona botga yozishi mumkin, javob markaz kabinetidan keladi.', 'O‘qituvchi stavkasi — guruhlari to‘lovlaridan foiz, daromad avtomatik hisoblanadi.']]],
      faq: [['IELTS va CEFR kurslariga mos keladimi?', 'Ha. Guruhlar, darajalar va narxni o‘zingiz belgilaysiz, shuning uchun istalgan format mos: umumiy ingliz tili, IELTS, CEFR, SAT.'], ['O‘qituvchi to‘lovlarni ko‘radimi?', 'Agar ruxsat bermasangiz — yo‘q. O‘qituvchi o‘z guruhlarini ko‘radi va darslarni belgilaydi.'], ['Narxi qancha?', '14 kun bepul, keyin oyiga 199 000 so‘m (100 tagacha o‘quvchi) yoki 399 000 so‘m (cheklovsiz).']] } },

  { id: 'pay', ru: { slug: 'uchet-oplat-i-dolzhnikov', title: 'Учёт оплат и должников в учебном центре — Click, Payme, Uzum | Darsbox', h1: 'Учёт оплат и должников в учебном центре', desc: 'Как вести учёт оплат учеников и не терять деньги: оплаты наличными, Click, Payme и Uzum, автоматический список должников, скидки, квитанции и напоминания родителям в Telegram.', lead: 'Большинство центров теряют деньги не из-за цен, а из-за забытых долгов: оплату записали в тетрадь, но не сверили с группой. В Darsbox каждая оплата привязана к ученику и месяцу, поэтому долг виден сразу.',
      secs: [['Как считается долг', ['Цена месяца берётся из группы ученика.', 'Если у ученика скидка — в процентах или суммой — долг считается от его личной цены.', 'Частичная оплата видна отдельно: «Частично», «Оплачено», «Не оплачено».', 'На главной — сколько собрано за месяц и сколько ещё ожидается.']],
        ['Приём оплаты за 10 секунд', ['Выберите ученика — сумма долга подставится сама.', 'Укажите способ: наличные, карта, Click, Payme, Uzum, перевод.', 'Распечатайте или отправьте квитанцию с логотипом центра.', 'Родитель сразу получает в Telegram сообщение «Оплата получена».']],
        ['Работа с должниками', ['Список должников месяца с суммами, от самого большого долга.', 'Напоминание всем родителям в Telegram одной кнопкой — текст на узбекском и русском.', 'Без Telegram — готовый текст напоминаний копируется для SMS или WhatsApp.']]],
      faq: [['Подключается ли онлайн-оплата Click и Payme?', 'Сейчас Darsbox ведёт учёт оплат по способам — наличные, Click, Payme, Uzum. Платёж проводится как обычно, а в CRM вы фиксируете его за пару секунд.'], ['Можно дать скидку одному ученику?', 'Да, в карточке ученика: в процентах или фиксированной суммой в месяц, с указанием причины.'], ['Кто видит оплаты?', 'Владелец и сотрудники с правом «Оплаты». Учителя без этого права оплат не видят.']] },
    uz: { slug: 'tolovlar-va-qarzdorlar-hisobi', title: 'O‘quv markazida to‘lovlar va qarzdorlar hisobi — Click, Payme, Uzum | Darsbox', h1: 'To‘lovlar va qarzdorlar hisobi', desc: 'O‘quvchilar to‘lovlarini qanday hisobga olish va pul yo‘qotmaslik: naqd, Click, Payme va Uzum to‘lovlari, avtomatik qarzdorlar ro‘yxati, chegirmalar, kvitansiyalar va Telegram eslatmalari.', lead: 'Ko‘p markazlar pulni narx tufayli emas, unutilgan qarzlar tufayli yo‘qotadi: to‘lov daftarga yozilgan, lekin guruh bilan solishtirilmagan. Darsbox’da har bir to‘lov o‘quvchi va oyga bog‘langan, shuning uchun qarz darhol ko‘rinadi.',
      secs: [['Qarz qanday hisoblanadi', ['Oylik narx o‘quvchining guruhidan olinadi.', 'O‘quvchida chegirma bo‘lsa — foiz yoki summa — qarz uning shaxsiy narxidan hisoblanadi.', 'Qisman to‘lov alohida ko‘rinadi: «Qisman», «To‘langan», «To‘lanmagan».', 'Bosh sahifada — oy davomida qancha yig‘ilgani va yana qancha kutilayotgani.']],
        ['To‘lovni 10 soniyada qabul qilish', ['O‘quvchini tanlang — qarz summasi o‘zi qo‘yiladi.', 'Usulni ko‘rsating: naqd, karta, Click, Payme, Uzum, o‘tkazma.', 'Markaz logotipi bilan kvitansiyani chop eting yoki yuboring.', 'Ota-ona darhol Telegram’da «To‘lov qabul qilindi» xabarini oladi.']],
        ['Qarzdorlar bilan ishlash', ['Oy qarzdorlari ro‘yxati summalar bilan, eng katta qarzdan boshlab.', 'Barcha ota-onalarga Telegram’da bitta tugma bilan eslatma — o‘zbek va rus tillarida.', 'Telegram bo‘lmasa — eslatmalar matni SMS yoki WhatsApp uchun nusxalanadi.']]],
      faq: [['Click va Payme onlayn to‘lovi ulanadimi?', 'Hozir Darsbox to‘lovlarni usullar bo‘yicha hisobga oladi — naqd, Click, Payme, Uzum. To‘lov odatdagidek amalga oshiriladi, CRM’da esa uni bir necha soniyada qayd etasiz.'], ['Bitta o‘quvchiga chegirma berish mumkinmi?', 'Ha, o‘quvchi kartochkasida: foiz yoki oyiga qat’iy summa, sababini ko‘rsatib.'], ['To‘lovlarni kim ko‘radi?', 'Rahbar va «To‘lovlar» ruxsati bor xodimlar. Bu ruxsatsiz o‘qituvchilar to‘lovlarni ko‘rmaydi.']] } },

  { id: 'tg', ru: { slug: 'uvedomleniya-roditelyam-v-telegram', title: 'Уведомления родителям в Telegram о пропусках и оплатах | Darsbox', h1: 'Уведомления родителям в Telegram', desc: 'Автоматические сообщения родителям в Telegram: ученик пропустил или опоздал на урок, оплата получена, напоминание о долге. На узбекском и русском, с названием вашего центра.', lead: 'Родители в Узбекистане живут в Telegram. Darsbox отправляет им сообщения от имени вашего центра: о пропуске урока, об опоздании, о полученной оплате и о долге за месяц. Без отдельного бота и настройки.',
      secs: [['Какие сообщения получают родители', ['Пропуск урока — сразу после отметки учителем.', 'Опоздание — с названием группы и датой.', 'Оплата получена — сумма и курс.', 'Напоминание об оплате — остаток долга за текущий месяц.', 'Каждое сообщение на двух языках — узбекском и русском — и с названием вашего центра.']],
        ['Как подключить родителя', ['В списке учеников нажмите кнопку Telegram — появится персональная ссылка.', 'Отправьте её родителю. Он открывает ссылку и сразу подключён.', 'Можно сразу получить ссылки для всех родителей и разослать их.', 'Родитель отключается командой /stop в любой момент.']],
        ['Обратная связь', ['Родитель пишет в бот — сообщение попадает в чат центра в кабинете.', 'Администратор отвечает из кабинета, ответ приходит родителю в Telegram.', 'Учитель видит переписку только по ученикам своих групп.']]],
      faq: [['Нужно создавать своего бота?', 'Нет. Используется общий бот Darsbox, а каждое сообщение подписано названием вашего центра.'], ['Видят ли родители данные других учеников?', 'Нет. Родитель получает сообщения только о своём ребёнке.'], ['Сколько стоят уведомления?', 'Они входят во все тарифы, включая пробный период.']] },
    uz: { slug: 'ota-onalarga-telegram-xabarlar', title: 'Ota-onalarga dars qoldirish va to‘lovlar haqida Telegram xabarlari | Darsbox', h1: 'Ota-onalarga Telegram xabarlari', desc: 'Ota-onalarga Telegram’da avtomatik xabarlar: o‘quvchi darsga kelmadi yoki kechikdi, to‘lov qabul qilindi, qarz haqida eslatma. O‘zbek va rus tillarida, markazingiz nomi bilan.', lead: 'O‘zbekistonda ota-onalar Telegram’dan foydalanadi. Darsbox ularga markazingiz nomidan xabar yuboradi: dars qoldirilgani, kechikish, qabul qilingan to‘lov va oylik qarz haqida. Alohida bot va sozlashsiz.',
      secs: [['Ota-onalar qanday xabarlar oladi', ['Dars qoldirildi — o‘qituvchi belgilagandan so‘ng darhol.', 'Kechikish — guruh nomi va sana bilan.', 'To‘lov qabul qilindi — summa va kurs.', 'To‘lov eslatmasi — joriy oy uchun qolgan qarz.', 'Har bir xabar ikki tilda — o‘zbek va rus — va markazingiz nomi bilan.']],
        ['Ota-onani qanday ulash kerak', ['O‘quvchilar ro‘yxatida Telegram tugmasini bosing — shaxsiy havola paydo bo‘ladi.', 'Uni ota-onaga yuboring. U havolani ochadi va darhol ulanadi.', 'Barcha ota-onalar uchun havolalarni birdaniga olib, tarqatish mumkin.', 'Ota-ona istalgan vaqtda /stop buyrug‘i bilan o‘chiradi.']],
        ['Qayta aloqa', ['Ota-ona botga yozadi — xabar kabinetdagi markaz chatiga tushadi.', 'Administrator kabinetdan javob beradi, javob ota-onaga Telegram’da keladi.', 'O‘qituvchi faqat o‘z guruhlari o‘quvchilari bo‘yicha yozishmani ko‘radi.']]],
      faq: [['O‘z botimni yaratishim kerakmi?', 'Yo‘q. Darsbox’ning umumiy boti ishlatiladi, har bir xabar esa markazingiz nomi bilan imzolanadi.'], ['Ota-onalar boshqa o‘quvchilar ma’lumotlarini ko‘radimi?', 'Yo‘q. Ota-ona faqat o‘z farzandi haqida xabar oladi.'], ['Xabarlar qancha turadi?', 'Ular barcha tariflarga, jumladan sinov davriga ham kiradi.']] } },

  { id: 'att', ru: { slug: 'uchet-poseshchaemosti-uchenikov', title: 'Учёт посещаемости учеников в учебном центре с телефона | Darsbox', h1: 'Учёт посещаемости учеников', desc: 'Электронный журнал посещаемости для учебного центра: учитель отмечает урок с телефона за 10 секунд, пропуски и опоздания видны по каждому ученику, родители получают уведомления в Telegram.', lead: 'Бумажный журнал теряется, а Excel никто не заполняет вовремя. В Darsbox учитель отмечает урок с телефона прямо в классе: пришёл, опоздал, не пришёл. Владелец видит посещаемость по группам, а родители узнают о пропуске в тот же час.',
      secs: [['Отметка урока', ['Учитель входит под своим логином и видит уроки на сегодня.', 'Один экран — список группы, три кнопки на ученика.', 'Отметку можно поправить в тот же день и на следующий.']],
        ['Что видит руководитель', ['Посещаемость по каждой группе и каждому ученику.', 'Какие уроки сегодня по расписанию и какие уже отмечены.', 'Ученики, которые часто пропускают, — повод позвонить родителям, пока ученик не ушёл.']],
        ['Связь с родителями', ['Пропуск и опоздание сразу уходят родителю в Telegram.', 'Родитель может ответить в бот, а сообщение увидит администратор.']]],
      faq: [['Нужен ли учителю компьютер?', 'Нет, достаточно телефона с браузером.'], ['Учитель видит другие группы?', 'Нет, только свои. Права настраиваются владельцем.'], ['Можно отмечать задним числом?', 'Отметку можно поставить или исправить в день урока и на следующий день.']] },
    uz: { slug: 'oquvchilar-davomati-hisobi', title: 'O‘quv markazida o‘quvchilar davomatini telefondan hisobga olish | Darsbox', h1: 'O‘quvchilar davomati hisobi', desc: 'O‘quv markazi uchun elektron davomat jurnali: o‘qituvchi darsni telefondan 10 soniyada belgilaydi, har bir o‘quvchi bo‘yicha qoldirish va kechikishlar ko‘rinadi, ota-onalar Telegram’da xabar oladi.', lead: 'Qog‘oz jurnal yo‘qoladi, Excel’ni esa hech kim o‘z vaqtida to‘ldirmaydi. Darsbox’da o‘qituvchi darsni sinfning o‘zida telefondan belgilaydi: keldi, kechikdi, kelmadi. Rahbar guruhlar bo‘yicha davomatni ko‘radi, ota-onalar esa o‘sha soatda biladi.',
      secs: [['Darsni belgilash', ['O‘qituvchi o‘z logini bilan kiradi va bugungi darslarni ko‘radi.', 'Bitta ekran — guruh ro‘yxati, har bir o‘quvchiga uchta tugma.', 'Belgini o‘sha kuni va ertasi kuni tuzatish mumkin.']],
        ['Rahbar nimani ko‘radi', ['Har bir guruh va har bir o‘quvchi bo‘yicha davomat.', 'Bugun jadval bo‘yicha qaysi darslar bor va qaysilari belgilangan.', 'Tez-tez dars qoldiradigan o‘quvchilar — u ketib qolmasidan oldin ota-onaga qo‘ng‘iroq qilish uchun sabab.']],
        ['Ota-onalar bilan aloqa', ['Dars qoldirish va kechikish darhol ota-onaga Telegram’da boradi.', 'Ota-ona botga javob yozishi mumkin, xabarni administrator ko‘radi.']]],
      faq: [['O‘qituvchiga kompyuter kerakmi?', 'Yo‘q, brauzerli telefon yetarli.'], ['O‘qituvchi boshqa guruhlarni ko‘radimi?', 'Yo‘q, faqat o‘zinikini. Ruxsatlarni rahbar sozlaydi.'], ['Orqaga sana bilan belgilash mumkinmi?', 'Belgini dars kuni va ertasi kuni qo‘yish yoki tuzatish mumkin.']] } },
];

const url = (L, slug) => slug ? `${SITE}/${slug}.html` : (L === 'uz' ? `${SITE}/?lang=uz` : `${SITE}/`);
const priceBlock = L => { const u = UI[L]; return `<section><h2>${u.price}</h2><div class="plans">${PLANS.map(p => `<div class="plan"><b>${esc(p[L])}</b><div class="pr">${p.price ? num(p.price) + ` <small>${u.perM}</small>` : u.free}</div><div>${p.days ? u.days(p.days) : p.limit ? u.lim(p.limit) : u.nolim}</div></div>`).join('')}</div></section>`; };

const CSS = `*{box-sizing:border-box}body{margin:0;background:#F5F1E8;color:#141519;font:16px/1.65 Manrope,system-ui,sans-serif}a{color:inherit}
.top{background:#141519;color:#fff}.top .w{display:flex;align-items:center;gap:14px;padding:14px 20px}.lg{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;text-decoration:none}.mk{width:34px;height:34px;border-radius:10px;background:#D3F36B;color:#141519;display:grid;place-items:center;font:italic 22px 'Instrument Serif',serif}
.sp{flex:1}.btn{display:inline-block;background:#D3F36B;color:#141519;font-weight:800;padding:11px 18px;border-radius:12px;text-decoration:none;white-space:nowrap}.ghost{background:transparent;color:#fff;border:1px solid #ffffff40}
.w{max-width:880px;margin:0 auto;padding:0 20px}.hero{background:#141519;color:#fff;padding:30px 0 50px}.hero h1{font:500 clamp(36px,6vw,58px)/1.08 'Playfair Display',serif;margin:10px 0 18px}.hero p{font-size:18px;opacity:.85;max-width:680px}.crumb{font-size:13px;opacity:.6}.crumb a{text-decoration:none}
main section{margin:40px 0}h2{font:500 30px/1.2 'Playfair Display',serif;margin:0 0 14px}ul{padding-left:20px}li{margin:6px 0}
.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.plan{background:#fff;border-radius:16px;padding:18px}.plan .pr{font-size:26px;font-weight:800;margin:6px 0}.plan small{font-size:13px;opacity:.6}
details{background:#fff;border-radius:14px;padding:14px 18px;margin:8px 0}summary{font-weight:700;cursor:pointer}.cta{background:#141519;color:#fff;border-radius:22px;padding:30px;text-align:center}.cta h2{color:#fff}
.more{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}.more a{background:#fff;border-radius:14px;padding:14px 16px;font-weight:700;text-decoration:none}
@media(max-width:520px){.top .w{gap:10px}.top .btn{padding:8px 12px;font-size:14px}.top .lg{font-size:17px}}
footer{padding:30px 0;font-size:14px;opacity:.7}footer a{margin-right:14px}`;

function page(P, L) {
  const t = P[L], o = P[L === 'ru' ? 'uz' : 'ru'], u = UI[L], self = url(L, t.slug);
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Darsbox', item: url(L) }, { '@type': 'ListItem', position: 2, name: t.h1, item: self }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  const others = PAGES.filter(x => x !== P).map(x => `<a href="/${x[L].slug}.html">${esc(x[L].h1)}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="${L}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${self}">
<link rel="alternate" hreflang="${L}" href="${self}">
<link rel="alternate" hreflang="${L === 'ru' ? 'uz' : 'ru'}" href="${url(L === 'ru' ? 'uz' : 'ru', o.slug)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Darsbox"><meta property="og:title" content="${esc(t.h1)} — Darsbox"><meta property="og:description" content="${esc(t.desc)}"><meta property="og:url" content="${self}"><meta property="og:image" content="${SITE}/media/og.png"><meta property="og:locale" content="${L === 'ru' ? 'ru_RU' : 'uz_UZ'}">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Playfair+Display:wght@500&family=Manrope:wght@400;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header class="top"><div class="w"><a class="lg" href="${L === 'uz' ? '/?lang=uz' : '/'}"><span class="mk">d</span>Darsbox</a><span class="sp"></span><a href="/${o.slug}.html" style="font-size:14px;opacity:.8">${u.other}</a><a class="btn" href="${L === 'uz' ? '/?lang=uz' : '/'}#signup">${u.start}</a></div></header>
<div class="hero"><div class="w"><div class="crumb"><a href="${L === 'uz' ? '/?lang=uz' : '/'}">${u.home}</a> / ${esc(t.h1)}</div><h1>${esc(t.h1)}</h1><p>${esc(t.lead)}</p><p><a class="btn" href="${L === 'uz' ? '/?lang=uz' : '/'}#signup">${u.start}</a> <a class="btn ghost" href="${L === 'uz' ? '/?lang=uz' : '/'}#demo">${u.demo}</a></p></div></div>
<main class="w">
${t.secs.map(([h, items]) => `<section><h2>${esc(h)}</h2><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></section>`).join('\n')}
<section><h2>${u.how}</h2><ol>${u.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
${priceBlock(L)}
<section><h2>${u.faq}</h2>${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="cta"><h2>${u.final}</h2><p>${u.finalP}</p><a class="btn" href="${L === 'uz' ? '/?lang=uz' : '/'}#signup">${u.start}</a></section>
<section><h2>${u.more}</h2><div class="more">${others}</div></section>
</main>
<footer class="w">© Darsbox · <a href="${L === 'uz' ? '/?lang=uz' : '/'}">${u.home}</a><a href="/#privacy">${u.privacy}</a></footer>
</body>
</html>
`;
}

// ---- static landing text inside index.html (replaced by the app as soon as JavaScript runs) ----
function landingStatic(html) {
  const LT = Function(`${html.match(/const LT=\{[\s\S]*?\n\};/)[0].replace('const LT=', 'return ')}`)();
  const t = LT.ru, d = 14, f = s => String(s).replace(/\{d\}/g, d).replace(/<\/?em>/g, '');
  const links = L => PAGES.map(p => `<li><a href="/${p[L].slug}.html">${esc(p[L].h1)}</a></li>`).join('');
  return `<div class="seo-static" style="background:#141519;color:#F3EFE6;min-height:100vh;font-family:Manrope,system-ui,sans-serif"><style>.seo-static a{color:#D3F36B}.seo-static h1,.seo-static h2{font-family:'Playfair Display',serif;font-weight:500}</style><div style="max-width:880px;margin:0 auto;padding:40px 20px">
<p>${esc(t.kick)}</p><h1>${esc(f(t.h))}</h1><p>${esc(t.p)}</p><p><a href="#signup">${esc(f(t.cta))}</a> · <a href="#demo">${esc(t.demo)}</a></p>
<h2>${esc(t.painH)}</h2><ul>${t.pains.map(([q, a]) => `<li><b>${esc(q)}</b> ${esc(a)}</li>`).join('')}</ul><p>${esc(t.answer)}</p>
<h2>${esc(t.featH)}</h2><p>${esc(t.featL)}</p><ul>${t.feats.map(([, h, p]) => `<li><b>${esc(h)}.</b> ${esc(p)}</li>`).join('')}</ul>
<h2>${esc(t.stepsH)}</h2><ol>${t.steps.map(([h, p]) => `<li><b>${esc(h)}.</b> ${esc(p)}</li>`).join('')}</ol>
<h2>${esc(t.priceH)}</h2><ul>${PLANS.map(p => `<li>${esc(p.ru)}: ${p.price ? num(p.price) + ' сум в месяц' : 'бесплатно 14 дней'}, ${p.limit ? `до ${p.limit} учеников` : 'без лимита учеников'}</li>`).join('')}</ul>
<h2>${esc(t.faqH)}</h2>${t.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(f(a))}</p>`).join('')}
<h2>Подробнее</h2><ul>${links('ru')}</ul><h2>O‘zbek tilida</h2><ul><li><a href="/?lang=uz">${esc(LT.uz.kick)}</a></li>${links('uz')}</ul>
</div></div>`;
}

const idxPath = path.join(ROOT, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const block = `<div id="root"><!--seo-->${landingStatic(idx)}<!--/seo--></div>`;
idx = /<div id="root">(<!--seo-->[\s\S]*?<!--\/seo-->)?<\/div>/.test(idx) ? idx.replace(/<div id="root">(<!--seo-->[\s\S]*?<!--\/seo-->)?<\/div>/, () => block) : (() => { throw new Error('root not found') })();
const topics = { ru: PAGES.map(p => [p.ru.slug, p.ru.h1]), uz: PAGES.map(p => [p.uz.slug, p.uz.h1]) };
idx = idx.replace(/\/\*topics\*\/[\s\S]*?\/\*\/topics\*\//, () => `/*topics*/const LP_TOPICS=${JSON.stringify(topics)};/*/topics*/`);
fs.writeFileSync(idxPath, idx);

for (const P of PAGES) for (const L of ['ru', 'uz']) fs.writeFileSync(path.join(ROOT, P[L].slug + '.html'), page(P, L));

const today = new Date().toISOString().slice(0, 10);
const entry = (loc, ru, uz, pr) => `  <url>\n    <loc>${loc}</loc>\n    <xhtml:link rel="alternate" hreflang="ru" href="${ru}"/>\n    <xhtml:link rel="alternate" hreflang="uz" href="${uz}"/>\n    <lastmod>${today}</lastmod>\n    <priority>${pr}</priority>\n  </url>`;
const urls = [entry(url('ru'), url('ru'), url('uz'), '1.0'), entry(url('uz'), url('ru'), url('uz'), '0.9'),
  ...PAGES.flatMap(p => [entry(url('ru', p.ru.slug), url('ru', p.ru.slug), url('uz', p.uz.slug), '0.8'), entry(url('uz', p.uz.slug), url('ru', p.ru.slug), url('uz', p.uz.slug), '0.8')])];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
console.log('pages:', PAGES.length * 2, 'sitemap urls:', urls.length);
