// The little picture each task gets by itself, from the words in it, in English and Arabic.
// Every line is one emoji and the words it stands for. In a title the longest match wins ("eye cream" before "cream").
(function () {
  'use strict';
  // What a task is about.
  var TASKS = `🦷 dentist, tooth, teeth, braces, orthodontist, سنان, دكتور سنان, دكتور الاسنان
🩺 doctor, dr, clinic, checkup, check up, hospital, physio, dermatologist, دكتور, دكتورة, عيادة, مستشفى, كشف
🩸 blood test, lab test, تحليل, تحاليل
👓 glasses, optician, eye doctor, نضارة, نظارة
💉 vaccine, injection, shot, تطعيم, حقنة
💊 pharmacy, صيدلية
🧠 therapy, therapist
🏋️ gym, workout, work out, exercise, weights, training, جيم, تمرين, رياضة
🏃 run, running, jog, jogging, جري
🚶 walk, walking, steps, مشي
🧘 yoga, meditate, meditation, stretch, stretching, pilates, يوجا
🏊 swim, swimming, pool, سباحة
🚴 bike, cycling, bicycle, عجلة
⚽ football, soccer, match, كورة, ماتش
🎾 tennis, padel, squash
🏀 basketball
✈️ flight, plane, airport, airline, fly, طيارة, مطار, سفر
🧳 pack, packing, suitcase, luggage, trip, travel, vacation, holiday, شنطة السفر, رحلة
🛂 passport, visa, باسبور, جواز, تاشيرة
🏨 hotel, airbnb, فندق
🚆 train, metro, قطر, مترو
🚌 bus, اتوبيس
🚕 taxi, uber, تاكسي, اوبر
🚗 car, drive, driving, parking, عربية, سيارة, العربية
⛽ gas, petrol, fuel, بنزين
🏖️ beach, sea, بحر, شاطئ, ساحل
🏕️ camping, camp
💇 haircut, hair, hairdresser, salon, barber, شعر, كوافير, حلاق
💅 nails, manicure, pedicure, مانيكير
🧖 spa, massage, facial, skincare, skin care, مساج
🚿 shower, bath, دش
😴 sleep, nap, نوم
🎂 birthday, bday, عيد ميلاد
🎁 gift, present, هدية
🎉 party, celebrate, celebration, حفلة
💍 wedding, engagement, فرح, خطوبة
💕 date night, anniversary
🍽️ dinner, lunch, restaurant, reservation, غدا, عشا, مطعم, عزومة
🍳 breakfast, cook, cooking, فطار, طبخ, اطبخ
☕ coffee, cafe, كافيه
🎬 movie, film, cinema, فيلم, سينما
📺 series, episode, netflix, tv, show, مسلسل
🎮 game, gaming, لعبة
🎵 music, playlist, song, concert, اغنية
🎹 piano
🎸 guitar
🎨 draw, drawing, paint, painting, art, رسم
🧶 knit, knitting, crochet, كروشيه
📖 read, reading, book, novel, library, قراءة, كتاب, اقرا
🕌 mosque, pray, prayer, quran, صلاة, قران, جامع, مسجد
⛪ church, كنيسة
🎓 graduation, university, college, thesis, جامعة
🏫 school, مدرسة
📝 exam, test, quiz, essay, homework, assignment, notes, write, form, application, امتحان, واجب
📚 study, course, class, lesson, lecture, revise, revision, مذاكرة, اذاكر, ذاكر, كورس, درس, محاضرة
🗣️ english, arabic, french, spanish, german, language
💼 interview, job, cv, resume, office, work, شغل, انترفيو, مقابلة
📊 report, presentation, slides, budget, spreadsheet, تقرير, عرض
💻 laptop, computer, code, coding, website, لابتوب
📱 phone, mobile, app, sim, موبايل
🖨️ print, printer, scan, طباعة, اطبع
🧾 bill, invoice, receipt, tax, taxes, rent, فاتورة, فواتير, ايجار, ضرايب
⚡ electricity, كهربا, كهرباء
🏦 bank, atm, transfer, loan, بنك, تحويل
💵 money, cash, salary, فلوس, مرتب
📦 package, parcel, delivery, box, boxes, طرد, شحنة
📮 post office, letter, mail, stamp
🧺 laundry, wash clothes, dry cleaning, غسيل
👕 iron, ironing, clothes, مكوى, كوي, هدوم
🧹 vacuum, sweep, mop, tidy, room, tidy up, declutter, organize, organise, ترتيب, كنس
🍽️ dishes, dishwasher, مواعين
🗑️ trash, garbage, bin, bins, rubbish, زبالة
🛏️ bed, سرير
🪴 plant, plants, garden, gardening, زرع
🔧 repair, fix, plumber, mechanic, maintenance, سباك, تصليح, صيانة
🔌 electrician, كهربائي
🔑 key, keys, مفتاح
🐶 dog, puppy, كلب
🐱 cat, kitten, قطة, القطة
🐾 vet, pet
👶 baby, babysitter, بيبي
🧒 kid, kids, children, son, daughter, اولاد, ولاد
👨‍👩‍👧 family, parents, عيلة, اهل
👵 grandma, grandmother, تيتة
👴 grandpa, grandfather, جدو
👭 friend, friends, girls, اصحاب, صاحبتي
📸 photo, photos, picture, camera, صور
⏰ alarm, wake up, wake
🗓️ calendar, schedule, plan, خطة
🔐 password
🪪 id card, licence, license, بطاقة, رخصة
🛡️ insurance, تامين
🛒 groceries, grocery, shopping, supermarket, سوبر ماركت, تسوق
💧 drink water, water
🎤 podcast, sing
💌 invitation, invite, thank you note`;
  // What you do. Only used when nothing above or in the shop matches: "Call the dentist" is a tooth, "Call Sara" is a phone.
  var VERBS = `📞 call, phone call, ring, اتصل, اتصال, مكالمة, كلم, اكلم
📧 email, e-mail, inbox, ايميل
💬 text, message, reply, whatsapp, رسالة, رد
👥 meeting, meet, standup, conference, zoom, اجتماع, ميتنج
📅 appointment, book, reserve, معاد, ميعاد, احجز, حجز
💳 pay, payment, renew, subscription, ادفع, دفع
🛍️ buy, order, purchase, return, اشتري, اشترى, هات
🧽 clean, cleaning, wash, scrub, تنظيف, نضف, انضف
📤 send, submit, upload, ابعت
🔎 search, find, research, look for
🚪 visit, زيارة
📺 watch, اتفرج
⏳ finish, deadline
💡 idea, brainstorm`;
  // Things to buy. Also tells the app that "get eggs" is shopping and "get a haircut" is not.
  var SHOP = `🥛 milk, oat milk, almond milk, coconut milk, cream, whipping cream, cooking cream, yogurt, yoghurt, rayeb, labneh, لبن, حليب, زبادي, رايب, لبنة, قشطة, كريمة
🥚 egg, بيض, بيضة
🧀 cheese, feta, mozzarella, cheddar, parmesan, halloumi, gouda, جبنة, جبن, رومي, موتزاريلا, شيدر, حلوم
🧈 butter, margarine, ghee, زبدة, سمنة, سمن
🍞 bread, toast, bun, loaf, breadcrumb, توست, بقسماط
🫓 pita, baladi bread, flatbread, tortilla, عيش, خبز
🥖 baguette, fino, فينو
🥐 croissant, pastry, pate, كرواسون, باتيه
🥨 pretzel
🥯 bagel
🥞 pancake, بان كيك
🧇 waffle, وافل
🍚 rice, رز, ارز
🍝 pasta, spaghetti, macaroni, penne, lasagna, vermicelli, مكرونة, معكرونة, سباجيتي, شعرية
🍜 noodle, indomie, ramen, اندومي, نودلز
🌾 flour, wheat, semolina, bulgur, starch, yeast, دقيق, سميد, برغل, نشا, خميرة
🥣 cereal, oat, oatmeal, granola, cornflake, muesli, شوفان, كورن فليكس, جرانولا
🥫 ketchup, كاتشب, mayonnaise, mayo, mustard, sauce, soy sauce, مايونيز, مستردة, صوص, canned, tomato paste, tomato sauce, canned food, صلصة, معلبات
🍅 tomato, طماطم, قوطة
🥔 potato, بطاطس, بطاطا
🍠 sweet potato, بطاطا حلوة
🥕 carrot, جزر
🥒 cucumber, pickle, zucchini, courgette, خيار, مخلل, كوسة
🥬 lettuce, spinach, cabbage, kale, arugula, molokhia, mulukhiyah, celery, خس, سبانخ, كرنب, جرجير, ملوخية, كرفس
🥦 broccoli, cauliflower, بروكلي, قرنبيط
🧅 onion, spring onion, shallot, بصل
🧄 garlic, ثوم, توم
🌶️ chili, chilli, hot pepper, hot sauce, tabasco, paprika, شطة, فلفل حار
🫑 bell pepper, capsicum, فلفل, فلفل الوان, فلفل رومي
🌽 corn, popcorn corn, ذرة
🍆 eggplant, aubergine, باذنجان, بتنجان
🍄 mushroom, مشروم, فطر
🥑 avocado, guacamole, افوكادو
🫒 olive, olive oil, زيتون, زيت زيتون
🛢️ motor oil, engine oil, زيت عربية
🫙 oil, cooking oil, sunflower oil, corn oil, vinegar, tahini, tahina, زيت, خل, طحينة, برطمان
🌿 mint, basil, parsley, coriander, cilantro, dill, thyme, rosemary, oregano, herb, zaatar, za3tar, نعناع, ريحان, بقدونس, كزبرة, شبت, زعتر
🫘 bean, lentil, chickpea, hummus, foul, ful, fava, kidney bean, فول, عدس, حمص, لوبيا, فاصوليا
🫛 pea, green bean, بسلة, فاصوليا خضرا
🥗 salad, سلطة
🍎 apple, fruit, تفاح, فاكهة
🍐 pear, guava, كمثرى, جوافة
🍌 banana, موز
🍊 orange, tangerine, mandarin, clementine, برتقال, يوسفي
🍋 lemon, lime, ليمون, لمون
🍇 grape, raisin, عنب, زبيب
🍓 jam, marmalade, مربى, strawberry, berry, raspberry, فراولة
🫐 blueberry, blackberry, توت
🥭 mango, مانجو, مانجا
🍍 pineapple, اناناس
🍉 watermelon, بطيخ
🍈 melon, cantaloupe, شمام, كانتالوب
🍑 peach, apricot, plum, خوخ, مشمش, برقوق
🍒 cherry, كرز
🥝 kiwi, كيوي
🌴 تمر, بلح
🥥 coconut, coconut oil, جوز هند
🍗 chicken, turkey, duck, chicken breast, nugget, فراخ, دجاج, بانيه, ديك رومي, بط
🥩 meat, beef, steak, lamb, veal, minced meat, liver, kofta, لحمة, لحم, لحمة مفرومة, كبدة, كفتة, ستيك
🌭 sausage, hot dog, سجق, هوت دوج, سوسيس
🥓 bacon, pastrami, basterma, lunchon, luncheon, salami, ham, بسطرمة, لانشون, سلامي
🐟 fish, tuna, salmon, sardine, tilapia, سمك, تونة, سلمون, سردين, رنجة, فسيخ
🦐 shrimp, prawn, جمبري
🦑 squid, calamari, كاليماري, سبيط
🍕 pizza, بيتزا
🍔 burger, برجر
🍟 fries, french fries, frozen fries
🥙 shawarma, falafel, taameya, kebab, شاورما, طعمية, فلافل, كباب
🍣 sushi, سوشي
🍲 soup, broth, stock cube, koshary, شوربة, مرقة, كشري
🥪 sandwich, ساندوتش
🧂 salt, spice, black pepper, pepper, cumin, cinnamon, turmeric, curry, seasoning, ملح, بهارات, فلفل اسود, كمون, قرفة, كركم, كاري
🍬 sugar, diet sugar, سكر, candy, gum, haribo, بونبون, حلويات, لبان
🍯 honey, عسل
🍫 chocolate, nutella, cocoa, kinder, snickers, twix, galaxy, kitkat, شوكولاتة, شيكولاتة, نوتيلا, كاكاو
🍪 cookie, biscuit, oreo, cracker, بسكويت, بسكوت, كوكيز
🍰 cake, cheesecake, كيك, كيكة, تورتة, جاتوه
🧁 cupcake, muffin, vanilla, baking powder, baking soda, كب كيك, فانيليا, بيكنج بودر
🍩 donut, doughnut, دونات
🍮 pudding, custard, jelly, creme caramel, كاسترد, مهلبية, جيلي
🍨 ice cream, gelato, ايس كريم
🍡 halawa, halva, kunafa, basbousa, baklava, حلاوة, كنافة, بسبوسة, بقلاوة
🥜 nut, peanut, almond, cashew, pistachio, walnut, hazelnut, peanut butter, سوداني, لوز, كاجو, فستق, عين جمل, بندق, مكسرات, لب
🍿 popcorn, chip, crisp, doritos, lays, pringles, chipsy, snack, فشار, شيبسي
💧 water, mineral water, مية, مياه, ماء
🧃 juice, orange juice, apple juice, عصير
🥤 soda, cola, pepsi, coke, cocacola, coca cola, sprite, fanta, seven up, 7up, soft drink, energy drink, red bull, redbull, بيبسي, كوكاكولا, كولا, سفن, سبرايت
☕ coffee machine, coffee maker, kettle, milk frother, كاتل, coffee, espresso, nescafe, latte, cappuccino, coffee mug, mug, coffee cup, قهوة, بن, نسكافيه, مج
🍵 tea, green tea, matcha, tea bag, hibiscus, karkade, lipton, tea cup, شاي, كركديه, ينسون
🧊 ice cube, تلج, ثلج
🍺 beer, بيرة
🍷 wine
🍼 baby milk, baby formula, baby bottle, pacifier, baby food, cerelac, لبن اطفال, ببرونة, سيريلاك
👶 diaper, nappy, baby wipe, pampers, حفاضات, حفاضة, بامبرز
🐱 cat food, cat litter, dry food, اكل قطط, رمل قطط
🐶 dog food, اكل كلاب
🧴 shampoo, conditioner, lotion, body lotion, moisturizer, moisturiser, sunscreen, sunblock, face cream, hand cream, body cream, eye cream, night cream, shaving cream, hair cream, serum, body wash, shower gel, hair oil, body oil, deodorant, sanitizer, dettol, شامبو, بلسم, كريم, لوشن, مزيل, واقي شمس, شاور جيل, زيت شعر, ديتول
🧼 soap, hand soap, dish soap, detergent, dishwasher tablet, glass cleaner, bleach, clorox, softener, washing powder, laundry soap, persil, ariel, face wash, cleanser, صابون, صابون مواعين, مسحوق, مسحوق غسيل, منظف, كلور, برسيل, اريال, داوني
🪥 toothbrush, toothpaste, floss, mouthwash, معجون, معجون سنان, فرشة سنان, فرشاة سنان, فرشاة
🧻 toilet paper, tissue, paper towel, kitchen roll, napkin, wet wipe, wipe, facial tissue, مناديل, ورق تواليت, مناديل مبللة
🪒 razor, shaver, shaving foam, ماكينة حلاقة, موس
🌸 perfume, freshener, air freshener, sanitary pad, tampon, عطر, برفان, معطر, فوط صحية, اولويز
💄 lipstick, makeup, mascara, foundation, concealer, blush, روج, مكياج, ميك اب, ماسكرا
💅 nail polish, مانيكير
💊 medicine, medication, pill, vitamin, supplement, painkiller, panadol, paracetamol, ibuprofen, aspirin, antibiotic, دواء, دوا, ادوية, فيتامين, بانادول, مسكن
🩹 plaster, bandage, band aid, cotton, cotton pad, بلاستر, شاش, قطن
🌡️ thermometer, ترمومتر
👁️ contact lens, eye drop, عدسات, قطرة
🧽 sponge, dish sponge, سفنجة, اسفنجة, سفنج
🧹 broom, vacuum cleaner, dustpan, مكنسة, ممسحة, مقشة
🪣 bucket, جردل
🗑️ trash bag, garbage bag, bin bag, trash can, اكياس زبالة, باسكت
🧺 basket, laundry basket, سبت
🫧 bubble
💡 lamp, bulb, light bulb, lightbulb, لمبة, لمض, اباجورة
🕯️ candle, شمعة, شمع
🔋 battery, power bank, بطارية, بطاريات, حجارة, باور بانك
🔥 lighter, كبريت, ولاعة
🍽️ bowl, tray, طبق, اطباق, صينية
🥄 spoon, معلقة, معالق
🍴 fork, cutlery, شوكة, شوك
🔪 knife, bread knife, سكينة, سكاكين
🍳 pan, pot, frying pan, air fryer, rice cooker, fryer, stove, حلة, طاسة, قلاية
🥃 كوباية, كوبايات
🍶 bottle, water bottle, flask, thermos, ازازة, زجاجة
📦 container, storage box, carton, علبة, كرتونة, صندوق
🛏️ pillow, blanket, bed sheet, duvet, mattress, مخدة, بطانية, ملاية, لحاف, مرتبة
🪟 curtain, ستارة, ستاير
🪑 chair, stool, كرسي, كراسي
🛋️ sofa, couch, rug, carpet, كنبة, سجادة
🪞 mirror, مراية
🖼️ برواز, لوحة
🪴 pot plant, soil, vase, نبات, زرعة, فازة
💐 flower, bouquet, rose, ورد
🌱 seedling, بذور
🔨 hammer, nail, shelf, شاكوش, مسمار, رف
🪛 screwdriver, screw, drill, مفك, شنيور
🔧 wrench, مفتاح انجليزي
🧵 thread, sewing kit, rope, خيط, حبل
🔒 padlock, قفل
🎨 paint brush, دهان, الوان
🎧 headphone, earphone, earbud, airpod, headset, سماعة, سماعات
🔌 charger, cable, usb cable, adapter, phone charger, شاحن, سلك, وصلة, مشترك
📱 iphone, phone case, phone cover, screen protector, جراب, سكرينة
💻 macbook, laptop stand, laptop bag, لابتوب
🖥️ شاشة, تلفزيون
⌨️ keyboard, كيبورد
🖱️ mouse pad, ماوس
🖨️ ink, طابعة, حبر
📷 tripod, كاميرا
🔊 speaker, سبيكر
💾 usb, ssd, hard drive, memory card, flash drive, فلاشة, هارد
📶 router, راوتر
⌚ watch strap, smartwatch
🎮 controller, playstation, xbox, console, لعبة بلايستيشن, بلايستيشن
⏲️ timer, egg timer
🌀 fan, مروحة
❄️ air conditioner, ac, تكييف
💨 hair dryer, سشوار
👕 shirt, t-shirt, tshirt, blouse, polo, قميص, تيشيرت, تي شيرت, بلوزة
👖 jeans, trouser, pants, legging, بنطلون, جينز
🩳 شورت
👗 dress, skirt, فستان, جيبة
🧥 jacket, coat, hoodie, sweater, cardigan, pullover, جاكيت, بالطو, سويتر, هودي, بلوفر
🧣 scarf, hijab, طرحة, كوفية, سكارف
🧤 glove, جوانتي
🧢 hat, cap, كاب
🧦 sock, شراب, شرابات
👟 shoe, sneaker, running shoe, trainer, جزمة, كوتشي, حذاء
🩴 slipper, sandal, flip flop, شبشب, صندل
👢 boot, بوت
👙 swimsuit, bikini, bra, مايوه
👜 bag, handbag, purse, شنطة
🎒 backpack, school bag, شنطة ضهر, شنطة مدرسة
👛 wallet, محفظة
🧳 suitcase, luggage, شنطة سفر
🕶️ sunglasses, نضارة شمس
👓 glasses, نضارة
💍 ring, jewelry, خاتم
📿 necklace, bracelet, سلسلة, اسورة
☂️ umbrella, شمسية
📚 novel, كتب, رواية
📓 planner, notepad, كشكول, نوتة, كراسة
🖊️ marker, highlighter, قلم, اقلام
✏️ pencil, pencil case, eraser, قلم رصاص, مقلمة
📄 paper, printer paper, ورق
✂️ scissors, مقص
📎 stapler, clip, folder, tape, glue, sticker, لزق, صمغ, دباسة
🎁 present, gift card, gift box, هدية, هدايا
🎈 balloon, party, بالون, بلالين
🧸 teddy, doll, لعبة, لعب, عروسة
🧩 puzzle, lego, بازل
⚽ football, كورة
🏋️ dumbbell, weight, دمبل
🧘 yoga mat
🚲 bike, bicycle, عجلة
🎂 birthday cake, تورتة عيد ميلاد
🚬 cigarette, سجاير`;

  function plain(w) { return w.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة$/, 'ه').replace(/[\u064b-\u0652]/g, ''); }
  function wordsOf(s) { return String(s || '').toLowerCase().replace(/[’']s\b/g, '').match(/[\p{L}\p{M}\d]+/gu) || []; }
  function forms(w) {
    var p = plain(w);
    return [p, p.replace(/s$/, ''), p.replace(/es$/, ''), p.replace(/ies$/, 'y'), p.replace(/^ال/, ''), p.replace(/^لل/, ''), p.replace(/^وال/, '')];
  }
  function table(text) {
    var m = Object.create(null);
    text.split('\n').forEach(function (line) {
      var i = line.indexOf(' '), e = line.slice(0, i);
      line.slice(i + 1).split(', ').forEach(function (name) { var k = wordsOf(name).map(plain).join(' '); if (k && !m[k]) m[k] = e; });
    });
    return m;
  }
  var tasks = table(TASKS), verbs = table(VERBS), shop = table(SHOP);

  // The longest run of words with a picture. English puts the thing itself last ("birthday cake"), Arabic puts it first.
  function look(words, maps, arabic) {
    for (var n = Math.min(3, words.length); n; n--) {
      for (var i = 0; i + n <= words.length; i++) {
        var at = arabic ? i : words.length - n - i, run = words.slice(at, at + n);
        var start = run.slice(0, -1).map(function (f) { return f[0]; }).join(' ');
        for (var j = 0; j < run[n - 1].length; j++) for (var q = 0; q < maps.length; q++) {
          var e = maps[q][(start ? start + ' ' : '') + run[n - 1][j]];
          if (e) return e;
        }
      }
    }
    return '';
  }
  var known = Object.create(null), count = 0;
  function find(title) {
    title = String(title || '').slice(0, 200);
    if (known[title] !== undefined) return known[title];
    var arabic = /[\u0600-\u06ff]/.test(title), out = '';
    // The start of the title says what it is about: "milk and eggs" is milk, "dinner with Sara" is dinner.
    var parts = title.split(/[,،;:(]|\s(?:and|with|for|from|to|at|on|in|before|after|about|مع|من|في|عشان|قبل|بعد)(?=\s)/i)
      .map(function (p) { return wordsOf(p).slice(0, 15).map(forms); });
    for (var i = 0; i < parts.length && !out; i++) out = look(parts[i], [tasks, shop], arabic);
    for (i = 0; i < parts.length && !out; i++) out = look(parts[i], [verbs], arabic);
    if (count++ > 3000) { known = Object.create(null); count = 0; }
    return (known[title] = out);
  }
  function sold(name) { return look(wordsOf(name).slice(0, 15).map(forms), [shop], /[\u0600-\u06ff]/.test(name)); }

  window.DJEmoji = { find: find, sold: sold };
})();
