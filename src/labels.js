// What Chrome itself writes, in every language it comes in (read from Chrome 159's own language files).
// language: [its message for an empty required field, "Allow while visiting the site", "Allow", "Microphone"]
const L = {
  "af": ["Vul asseblief hierdie veld in.", "Laat toe terwyl jy die werf besoek", "Laat toe", "Mikrofoon"],
  "am": ["እባክዎ ይህን መስክ ይሙሉት።", "ጣቢያውን እየተጎበኘ ሳለ ፍቀድ", "ፍቀድ", "ማይክሮፎን"],
  "ar": ["يُرجى ملء هذا الحقل.", "السماح أثناء زيارة الموقع الإلكتروني", "سماح", "الميكروفون"],
  "bg": ["Моля, попълнете това поле.", "Разрешаване при посещение на сайта", "Разрешаване", "Микрофон"],
  "bn": ["দয়া করে এই ক্ষেত্রটি পূরণ করুন৷", "সাইট দেখার সময় অনুমতি দিন", "অনুমতি দিন", "মাইক্রোফোন"],
  "ca": ["Empleneu aquest camp.", "Permet mentre es visita el lloc web", "Permet", "Micròfon"],
  "cs": ["Vyplňte prosím toto pole.", "Povolit při návštěvách tohoto webu", "Povolit", "Mikrofon"],
  "da": ["Udfyld dette felt.", "Tillad, mens du besøger websitet", "Tillad", "Mikrofon"],
  "de": ["Fülle dieses Feld aus.", "Beim Besuch der Website erlauben", "Zulassen", "Mikrofon"],
  "el": ["Συμπληρώστε αυτό το πεδίο.", "Να επιτρέπεται κατά την επίσκεψη στον ιστότοπο", "Επιτρέπεται", "Μικρόφωνο"],
  "en-GB": ["Please fill in this field.", "Allow while visiting the site", "Allow", "Microphone"],
  "en-US": ["Please fill out this field.", "Allow while visiting the site", "Allow", "Microphone"],
  "es-419": ["Completa este campo", "Permitir mientras visito el sitio", "Permitir", "Micrófono"],
  "es": ["Completa este campo", "Permitir mientras se visita el sitio", "Permitir", "Micrófono"],
  "et": ["Täitke see väli.", "Luba saidi külastamise ajal", "Luba", "Mikrofon"],
  "fa": ["لطفاً این قسمت را تکمیل کنید.", "اجازه دادن درحین بازدید از سایت", "اجازه دادن", "میکروفن"],
  "fi": ["Täytä tämä kenttä.", "Salli sivustolla käytäessä", "Salli", "Mikrofoni"],
  "fil": ["Pakipunan ang field na ito.", "Payagan habang binibisita ang site", "Payagan", "Mikropono"],
  "fr": ["Veuillez renseigner ce champ.", "Autoriser pendant la visite du site", "Autoriser", "Micro"],
  "gu": ["કૃપા કરીને આ ફીલ્ડ ભરો.", "સાઇટની મુલાકાત લેતી વખતે મંજૂરી આપો", "મંજૂરી આપો", "માઇક્રોફોન"],
  "he": ["זהו שדה חובה.", "רק בזמן הביקור באתר", "זה בסדר", "מיקרופון"],
  "hi": ["कृपया इस फ़ील्ड को भरें.", "साइट पर जाने के दौरान अनुमति दें", "अनुमति दें", "माइक्रोफ़ोन"],
  "hr": ["Ispunite ovo polje.", "Dopusti tijekom posjeta web-lokaciji", "Dopusti", "Mikrofon"],
  "hu": ["Kérjük, töltse ki ezt a mezőt.", "Engedélyezés a webhely felkeresésekor", "Engedélyezés", "Mikrofon"],
  "id": ["Harap isi bidang ini.", "Izinkan saat mengunjungi situs", "Izinkan", "Mikrofon"],
  "it": ["Compila questo campo.", "Consenti durante la visita al sito", "Consenti", "Microfono"],
  "ja": ["このフィールドを入力してください。", "サイトへのアクセス時は許可", "許可する", "マイク"],
  "kn": ["ದಯವಿಟ್ಟು ಈ ಕ್ಷೇತ್ರವನ್ನು ಭರ್ತಿ ಮಾಡಿ.", "ಸೈಟ್‌ಗೆ ಭೇಟಿ ನೀಡುವಾಗ ಅನುಮತಿಸಿ", "ಅನುಮತಿಸಿ", "ಮೈಕ್ರೋಫೋನ್"],
  "ko": ["이 입력란을 작성하세요.", "사이트에 있는 동안 허용", "허용", "마이크"],
  "lt": ["Užpildykite šį lauką.", "Leisti lankantis svetainėje", "Leisti", "Mikrofonas"],
  "lv": ["Aizpildiet šo lauku.", "Atļaut vietnes apmeklēšanas laikā", "Atļaut", "Mikrofons"],
  "ml": ["ദയവായി ഈ ഫീല്‍ഡ് പൂരിപ്പിക്കുക.", "സൈറ്റ് സന്ദർശിക്കുമ്പോൾ അനുവദിക്കുക", "അനുവദിക്കൂ", "മൈക്രോഫോൺ"],
  "mr": ["कृपया हे फील्ड भरा.", "साइटला भेट देताना अनुमती द्या", "परवानगी द्या", "मायक्रोफोन"],
  "ms": ["Sila isikan medan ini.", "Benarkan semasa laman dilawati", "Benarkan", "Mikrofon"],
  "nb": ["Vennligst fyll ut dette feltet.", "Tillat mens du er på nettstedet", "Tillat", "Mikrofon"],
  "nl": ["Vul dit veld in.", "Toestaan tijdens websitebezoek", "Toestaan", "Microfoon"],
  "pl": ["Wypełnij to pole.", "Zezwalaj podczas odwiedzania witryny", "Zezwalaj", "Mikrofon"],
  "pt-BR": ["Preencha este campo.", "Permitir ao acessar o site", "Permitir", "Microfone"],
  "pt-PT": ["Preencha este campo.", "Permitir ao visitar o site", "Permitir", "Microfone"],
  "ro": ["Completează acest câmp.", "Permite în timpul accesării site-ului", "Permite", "Microfon"],
  "ru": ["Заполните это поле.", "Разрешить, когда я на сайте", "Разрешить", "Микрофон"],
  "sk": ["Vyplňte toto pole.", "Povoliť pri návšteve webu", "Povoliť", "Mikrofón"],
  "sl": ["Izpolnite to polje", "Dovoli med obiskom spletnega mesta", "Dovoli", "Mikrofon"],
  "sr": ["Попуните ово поље.", "Дозволи приликом посете сајту", "Дозволи", "Микрофон"],
  "sv": ["Fyll i det här fältet.", "Tillåt vid besök på webbplatsen", "Tillåt", "Mikrofon"],
  "sw": ["Tafadhali jaza sehemu hii.", "Ruhusu ninapotembelea tovuti", "Ruhusu", "Maikrofoni"],
  "ta": ["இந்தப் புலத்தை நிரப்புக.", "தளத்தைப் பார்வையிடும்போது அனுமதி", "அனுமதி", "மைக்ரோஃபோன்"],
  "te": ["దయచేసి ఈ ఫీల్డ్‌ను పూర్తి చేయండి.", "సైట్‌ను చూసేటప్పుడు అనుమతించండి", "అనుమతించండి", "మైక్రోఫోన్"],
  "th": ["โปรดกรอกฟิลด์นี้", "อนุญาตขณะเข้าชมเว็บไซต์", "อนุญาต", "ไมโครโฟน"],
  "tr": ["Lütfen bu alanı doldurun.", "Siteyi ziyaret ederken izin ver", "İzin ver", "Mikrofon"],
  "uk": ["Заповніть це поле.", "Дозволити під час відвідування сайту", "Дозволити", "Мікрофон"],
  "ur": ["براہ کرم یہ فیلڈ پُر کریں۔", "سائٹ کو ملاحظہ کرتے وقت اجازت دیں", "اجازت دیں", "مائیکروفون"],
  "vi": ["Vui lòng điền vào trường này.", "Cho phép mỗi khi truy cập trang web", "Cho phép", "Micrô"],
  "zh-CN": ["请填写此字段。", "在访问期间允许", "允许", "麦克风"],
  "zh-TW": ["請填寫這個欄位。", "造訪這個網站時允許", "允許", "麥克風"]
};

/** The language the browser's own popups are in. That can differ from the language it asks web pages for, so look at a text the browser writes itself. */
export const ui = (() => {
  let said = ''; try { const i = document.createElement('input'); i.required = true; said = i.validationMessage; } catch { }
  const seen = Object.keys(L).filter(k => L[k][0] === said), want = [Intl.DateTimeFormat().resolvedOptions().locale, navigator.language || ''], near = l => l.find(k => want.includes(k)) || l.find(k => want.some(w => w.slice(0, 2) === k.slice(0, 2)));
  const no = c => c.replace(/^(nn|no)\b/, 'nb'), key = seen.length ? near(seen) || seen[0] : near(Object.keys(L).filter(k => k.slice(0, 2) === no(want[0]).slice(0, 2)));
  return key ? { lang: key, visit: L[key][1], allow: L[key][2], mic: L[key][3] } : null;
})();
