import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'charity.lang';
export const LANGS = [
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
];

const dict = {
  en: {
    'app.name': 'Charity Manager',
    'nav.records': 'Records',
    'nav.persons': 'Persons',
    'nav.users': 'Users',
    'nav.settings': 'Settings',

    'c.logout': 'Logout',
    'c.save': 'Save',
    'c.cancel': 'Cancel',
    'c.edit': 'Edit',
    'c.delete': 'Delete',
    'c.close': 'Close',
    'c.you': '(you)',
    'c.active': 'Active',
    'c.inactive': 'Inactive',
    'c.created': 'Created',
    'c.added': 'Added',
    'c.name': 'Name',
    'c.fullName': 'Full name',
    'c.email': 'Email',
    'c.password': 'Password',
    'c.role': 'Role',
    'c.status': 'Status',
    'c.phone': 'Phone',
    'c.notes': 'Notes',
    'c.optional': '(optional)',
    'c.currency': 'Currency',
    'c.amount': 'Amount',
    'c.date': 'Date',
    'c.id': 'ID',
    'c.allRoles': 'All roles',
    'c.allStatuses': 'All statuses',
    'c.allCurrencies': 'All currencies',
    'c.tryFilters': 'Try changing the filters.',
    'c.clearFilters': 'Clear filters',
    'c.language': 'Language',

    'pg.rows': 'Rows per page',
    'pg.perPage': '{n} / page',
    'pg.prev': 'Prev',
    'pg.next': 'Next',
    'pg.range': '{from}–{to}',
    'pg.of': 'of',
    'pg.page': 'Page',

    'role.admin': 'Admin',
    'role.member': 'Charity Member',

    'cur.USD': 'US Dollar',
    'cur.ILS': 'Israeli Shekel',
    'cur.JOD': 'Jordanian Dinar',

    'err.index': 'A Firestore index is required for this filter. Deploy the indexes ({cmd}) or',
    'err.indexLink': 'create it here',
    'err.indexWait': 'Indexes take a few minutes to build.',
    'err.wrongCreds': 'Wrong email or password.',
    'err.invalidEmail': 'Invalid email address.',
    'err.emailInUse': 'This email is already registered.',
    'err.weakPassword': 'Password must be at least 6 characters.',
    'err.tooMany': 'Too many attempts. Try again later.',
    'err.network': 'Network error. Check your connection.',
    'err.apiKey': 'Invalid Firebase API key. Check the settings.',
    'err.notAllowed': 'Email/Password sign-in is not enabled in Firebase.',
    'err.permission': 'Permission denied. Make sure the Firestore rules are deployed.',
    'err.notRegistered': 'This account is not registered in the system. Ask the admin to add you.',
    'err.deactivated': 'Your account has been deactivated. Contact the admin.',
    'err.nameRequired': 'Name is required.',
    'err.passwordMismatch': 'Passwords do not match.',
    'err.timeout': 'Timed out. Check the Project ID and that Firestore is created.',

    'login.signIn': 'Sign in',
    'login.signInHint': 'Use the account the admin created for you.',
    'login.firstAdmin': 'Create the first admin',
    'login.firstAdminHint': 'No admin exists yet for this project. This account will become the administrator.',
    'login.confirm': 'Confirm password',
    'login.createAdmin': 'Create admin account',
    'login.forgot': 'Forgot password?',
    'login.enterEmail': 'Enter your email first.',
    'login.resetSent': 'Password reset email sent.',
    'login.project': 'Firebase project:',
    'login.changeConn': 'Change connection',
    'login.checkFailed': 'Setup check failed:',

    'set.title': 'Settings',
    'set.connected': 'Connected to project: {p}',
    'set.setupTitle': 'Firebase setup',
    'set.setupSub': 'Connect this app to your Firebase project.',
    'set.back': 'Back to login',
    'set.fromLink': 'Config loaded from a setup link (project {p}). Review it and press Save.',
    'set.quickPaste': 'Quick paste',
    'set.quickPasteHint': 'Firebase console → Project settings → Your apps → Web app → SDK setup and configuration. Paste the firebaseConfig object here.',
    'set.fill': 'Fill fields from pasted text',
    'set.pasteNone': 'Could not find any Firebase config values in the pasted text.',
    'set.filled': 'Config values filled in.',
    'set.credentials': 'Firebase credentials',
    'set.saveConnect': 'Save & connect',
    'set.test': 'Test connection',
    'set.copyLink': 'Copy setup link',
    'set.linkCopied': 'Setup link copied. Send it to members to configure their phones.',
    'set.copyPrompt': 'Copy this setup link:',
    'set.clear': 'Clear saved config',
    'set.clearConfirm': 'Remove the Firebase config saved on this device?',
    'set.note': 'The config is stored on this device only. Use “Copy setup link” to configure members’ phones in one tap. The Firebase web config is not a secret — access is protected by login and Firestore security rules.',
    'set.testOkAdmin': 'Connected to Firestore. Admin account already set up.',
    'set.testOkNoAdmin': 'Connected to Firestore. No admin yet — you will create one after saving.',
    'set.testDenied': 'Reached Firestore, but access was denied. Deploy the Firestore rules (npm run deploy:rules).',
    'set.checklist': 'Firebase checklist',
    'set.check1': 'Authentication → Sign-in method → enable Email/Password.',
    'set.check2': 'Firestore Database is created.',
    'set.check3': 'Rules and indexes are deployed: npm run deploy:firestore',
    'set.f.apiKey': 'API Key',
    'set.f.authDomain': 'Auth Domain',
    'set.f.projectId': 'Project ID',
    'set.f.storageBucket': 'Storage Bucket',
    'set.f.messagingSenderId': 'Messaging Sender ID',
    'set.f.appId': 'App ID',

    'users.title': 'Users',
    'users.sub': 'Admins and charity members who can use the app',
    'users.add': 'Add user',
    'users.edit': 'Edit user',
    'users.search': 'Search name or email…',
    'users.none': 'No users found',
    'users.noneHint': 'Add your first user.',
    'users.created': 'User created.',
    'users.updated': 'User updated.',
    'users.activate': 'Activate',
    'users.deactivate': 'Deactivate',
    'users.confirmActivate': 'Activate {name}?',
    'users.confirmDeactivate': 'Deactivate {name}?',
    'users.activated': 'User activated.',
    'users.deactivated': 'User deactivated.',
    'users.reset': 'Send password reset',
    'users.confirmReset': 'Send a password reset email to {email}?',
    'users.resetSent': 'Password reset email sent.',
    'users.emailLocked': 'Email cannot be changed.',
    'users.passwordHint': 'At least 6 characters. The user can change it via “Forgot password”.',
    'users.ownRole': 'You cannot change your own role.',

    'persons.title': 'Charity persons',
    'persons.sub': 'People who pay donations',
    'persons.add': 'Add person',
    'persons.addTitle': 'Add charity person',
    'persons.editTitle': 'Edit charity person',
    'persons.searchName': 'Search by name…',
    'persons.searchId': 'Search by ID (starts with)…',
    'persons.byName': 'By name',
    'persons.byId': 'By ID',
    'persons.none': 'No persons found',
    'persons.noneHint': 'Add the first charity person.',
    'persons.idNumber': 'ID number',
    'persons.idHint': 'Unique — e.g. national ID.',
    'persons.idLocked': 'The ID cannot be changed.',
    'persons.idInvalid': 'ID may only contain letters, numbers, "-" and "_" (max 40).',
    'persons.idExists': 'A person with ID "{id}" already exists ({name}).',
    'persons.defaultCurrency': 'Default currency',
    'persons.added': 'Person added.',
    'persons.updated': 'Person updated.',
    'persons.deleted': 'Person deleted.',
    'persons.hasRecords': 'This person has charity records. Delete the records first.',
    'persons.confirmDelete': 'Delete {name} ({id})?',
    'persons.addRecord': 'Add record',
    'persons.viewRecords': 'View records',

    'picker.placeholder': 'Search person by name or ID…',
    'picker.none': 'No persons found.',
    'picker.clear': 'Clear person',

    'rec.title': 'Charity records',
    'rec.sub': 'Amounts paid by charity persons',
    'rec.add': 'Add record',
    'rec.addTitle': 'Add charity record',
    'rec.editTitle': 'Edit charity record',
    'rec.person': 'Charity person',
    'rec.filterPerson': 'Filter by person…',
    'rec.from': 'From',
    'rec.to': 'To',
    'rec.none': 'No records found',
    'rec.noneHint': 'Add the first charity record.',
    'rec.totals': 'Totals for current filters',
    'rec.totalsFor': 'Totals for {name}',
    'rec.count': '{n} records',
    'rec.added': 'Record added.',
    'rec.updated': 'Record updated.',
    'rec.deleted': 'Record deleted.',
    'rec.confirmDelete': 'Delete this record of {amount} for {name}?',
    'rec.personRequired': 'Choose a charity person.',
    'rec.amountInvalid': 'Enter an amount greater than 0.',
    'rec.dateRequired': 'Date is required.',
    'rec.by': 'By',
  },

  ar: {
    'app.name': 'إدارة الجمعية الخيرية',
    'nav.records': 'السجلات',
    'nav.persons': 'المتبرعون',
    'nav.users': 'المستخدمون',
    'nav.settings': 'الإعدادات',

    'c.logout': 'تسجيل الخروج',
    'c.save': 'حفظ',
    'c.cancel': 'إلغاء',
    'c.edit': 'تعديل',
    'c.delete': 'حذف',
    'c.close': 'إغلاق',
    'c.you': '(أنت)',
    'c.active': 'فعّال',
    'c.inactive': 'معطّل',
    'c.created': 'تاريخ الإنشاء',
    'c.added': 'تاريخ الإضافة',
    'c.name': 'الاسم',
    'c.fullName': 'الاسم الكامل',
    'c.email': 'البريد الإلكتروني',
    'c.password': 'كلمة المرور',
    'c.role': 'الصلاحية',
    'c.status': 'الحالة',
    'c.phone': 'الهاتف',
    'c.notes': 'ملاحظات',
    'c.optional': '(اختياري)',
    'c.currency': 'العملة',
    'c.amount': 'المبلغ',
    'c.date': 'التاريخ',
    'c.id': 'رقم الهوية',
    'c.allRoles': 'كل الصلاحيات',
    'c.allStatuses': 'كل الحالات',
    'c.allCurrencies': 'كل العملات',
    'c.tryFilters': 'جرّب تغيير عوامل التصفية.',
    'c.clearFilters': 'مسح التصفية',
    'c.language': 'اللغة',

    'pg.rows': 'عدد الصفوف في الصفحة',
    'pg.perPage': '{n} / صفحة',
    'pg.prev': 'السابق',
    'pg.next': 'التالي',
    'pg.range': '{from}–{to}',
    'pg.of': 'من',
    'pg.page': 'صفحة',

    'role.admin': 'مدير',
    'role.member': 'عضو الجمعية',

    'cur.USD': 'دولار أمريكي',
    'cur.ILS': 'شيكل',
    'cur.JOD': 'دينار أردني',

    'err.index': 'هذه التصفية تحتاج إلى فهرس في Firestore. انشر الفهارس ({cmd}) أو',
    'err.indexLink': 'أنشئه من هنا',
    'err.indexWait': 'يستغرق بناء الفهارس بضع دقائق.',
    'err.wrongCreds': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'err.invalidEmail': 'البريد الإلكتروني غير صالح.',
    'err.emailInUse': 'هذا البريد الإلكتروني مسجّل مسبقاً.',
    'err.weakPassword': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
    'err.tooMany': 'محاولات كثيرة. حاول لاحقاً.',
    'err.network': 'خطأ في الشبكة. تحقق من الاتصال.',
    'err.apiKey': 'مفتاح Firebase غير صالح. تحقق من الإعدادات.',
    'err.notAllowed': 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل في Firebase.',
    'err.permission': 'تم رفض الصلاحية. تأكد من نشر قواعد Firestore.',
    'err.notRegistered': 'هذا الحساب غير مسجّل في النظام. اطلب من المدير إضافتك.',
    'err.deactivated': 'تم تعطيل حسابك. تواصل مع المدير.',
    'err.nameRequired': 'الاسم مطلوب.',
    'err.passwordMismatch': 'كلمتا المرور غير متطابقتين.',
    'err.timeout': 'انتهت المهلة. تحقق من معرّف المشروع ومن إنشاء قاعدة Firestore.',

    'login.signIn': 'تسجيل الدخول',
    'login.signInHint': 'استخدم الحساب الذي أنشأه لك المدير.',
    'login.firstAdmin': 'إنشاء أول مدير',
    'login.firstAdminHint': 'لا يوجد مدير لهذا المشروع بعد. هذا الحساب سيصبح المدير.',
    'login.confirm': 'تأكيد كلمة المرور',
    'login.createAdmin': 'إنشاء حساب المدير',
    'login.forgot': 'نسيت كلمة المرور؟',
    'login.enterEmail': 'أدخل بريدك الإلكتروني أولاً.',
    'login.resetSent': 'تم إرسال رسالة إعادة تعيين كلمة المرور.',
    'login.project': 'مشروع Firebase:',
    'login.changeConn': 'تغيير الاتصال',
    'login.checkFailed': 'فشل فحص الإعداد:',

    'set.title': 'الإعدادات',
    'set.connected': 'متصل بالمشروع: {p}',
    'set.setupTitle': 'إعداد Firebase',
    'set.setupSub': 'اربط التطبيق بمشروع Firebase الخاص بك.',
    'set.back': 'العودة لتسجيل الدخول',
    'set.fromLink': 'تم تحميل الإعدادات من رابط إعداد (المشروع {p}). راجعها ثم اضغط حفظ.',
    'set.quickPaste': 'لصق سريع',
    'set.quickPasteHint': 'من لوحة Firebase ← إعدادات المشروع ← تطبيقاتك ← تطبيق الويب ← SDK setup and configuration. الصق كائن firebaseConfig هنا.',
    'set.fill': 'تعبئة الحقول من النص الملصق',
    'set.pasteNone': 'لم يتم العثور على أي قيم إعداد Firebase في النص.',
    'set.filled': 'تمت تعبئة الحقول.',
    'set.credentials': 'بيانات اعتماد Firebase',
    'set.saveConnect': 'حفظ واتصال',
    'set.test': 'اختبار الاتصال',
    'set.copyLink': 'نسخ رابط الإعداد',
    'set.linkCopied': 'تم نسخ رابط الإعداد. أرسله للأعضاء لإعداد هواتفهم.',
    'set.copyPrompt': 'انسخ رابط الإعداد:',
    'set.clear': 'حذف الإعدادات المحفوظة',
    'set.clearConfirm': 'حذف إعدادات Firebase المحفوظة على هذا الجهاز؟',
    'set.note': 'تُحفظ الإعدادات على هذا الجهاز فقط. استخدم «نسخ رابط الإعداد» لإعداد هواتف الأعضاء بلمسة واحدة. إعدادات الويب في Firebase ليست سرية — الحماية تتم عبر تسجيل الدخول وقواعد أمان Firestore.',
    'set.testOkAdmin': 'تم الاتصال بـ Firestore. حساب المدير موجود.',
    'set.testOkNoAdmin': 'تم الاتصال بـ Firestore. لا يوجد مدير بعد — ستنشئه بعد الحفظ.',
    'set.testDenied': 'تم الوصول إلى Firestore لكن تم رفض الصلاحية. انشر القواعد (npm run deploy:rules).',
    'set.checklist': 'قائمة التحقق في Firebase',
    'set.check1': 'Authentication ← Sign-in method ← فعّل Email/Password.',
    'set.check2': 'تم إنشاء قاعدة بيانات Firestore.',
    'set.check3': 'تم نشر القواعد والفهارس: npm run deploy:firestore',
    'set.f.apiKey': 'API Key',
    'set.f.authDomain': 'Auth Domain',
    'set.f.projectId': 'Project ID',
    'set.f.storageBucket': 'Storage Bucket',
    'set.f.messagingSenderId': 'Messaging Sender ID',
    'set.f.appId': 'App ID',

    'users.title': 'المستخدمون',
    'users.sub': 'المدراء وأعضاء الجمعية الذين يستخدمون التطبيق',
    'users.add': 'إضافة مستخدم',
    'users.edit': 'تعديل مستخدم',
    'users.search': 'ابحث بالاسم أو البريد…',
    'users.none': 'لا يوجد مستخدمون',
    'users.noneHint': 'أضف أول مستخدم.',
    'users.created': 'تم إنشاء المستخدم.',
    'users.updated': 'تم تحديث المستخدم.',
    'users.activate': 'تفعيل',
    'users.deactivate': 'تعطيل',
    'users.confirmActivate': 'تفعيل {name}؟',
    'users.confirmDeactivate': 'تعطيل {name}؟',
    'users.activated': 'تم تفعيل المستخدم.',
    'users.deactivated': 'تم تعطيل المستخدم.',
    'users.reset': 'إرسال إعادة تعيين كلمة المرور',
    'users.confirmReset': 'إرسال رسالة إعادة تعيين كلمة المرور إلى {email}؟',
    'users.resetSent': 'تم إرسال رسالة إعادة التعيين.',
    'users.emailLocked': 'لا يمكن تغيير البريد الإلكتروني.',
    'users.passwordHint': '6 أحرف على الأقل. يمكن للمستخدم تغييرها عبر «نسيت كلمة المرور».',
    'users.ownRole': 'لا يمكنك تغيير صلاحيتك.',

    'persons.title': 'المتبرعون',
    'persons.sub': 'الأشخاص الذين يدفعون التبرعات',
    'persons.add': 'إضافة متبرع',
    'persons.addTitle': 'إضافة متبرع',
    'persons.editTitle': 'تعديل متبرع',
    'persons.searchName': 'ابحث بالاسم…',
    'persons.searchId': 'ابحث برقم الهوية (يبدأ بـ)…',
    'persons.byName': 'بالاسم',
    'persons.byId': 'برقم الهوية',
    'persons.none': 'لا يوجد متبرعون',
    'persons.noneHint': 'أضف أول متبرع.',
    'persons.idNumber': 'رقم الهوية',
    'persons.idHint': 'فريد — مثل رقم الهوية الوطنية.',
    'persons.idLocked': 'لا يمكن تغيير رقم الهوية.',
    'persons.idInvalid': 'رقم الهوية يجب أن يحتوي على أحرف إنجليزية وأرقام و "-" و "_" فقط (40 كحد أقصى).',
    'persons.idExists': 'يوجد متبرع برقم الهوية "{id}" مسبقاً ({name}).',
    'persons.defaultCurrency': 'العملة الافتراضية',
    'persons.added': 'تمت إضافة المتبرع.',
    'persons.updated': 'تم تحديث المتبرع.',
    'persons.deleted': 'تم حذف المتبرع.',
    'persons.hasRecords': 'لهذا المتبرع سجلات. احذف السجلات أولاً.',
    'persons.confirmDelete': 'حذف {name} ({id})؟',
    'persons.addRecord': 'إضافة سجل',
    'persons.viewRecords': 'عرض السجلات',

    'picker.placeholder': 'ابحث عن متبرع بالاسم أو رقم الهوية…',
    'picker.none': 'لا يوجد متبرعون.',
    'picker.clear': 'إزالة المتبرع',

    'rec.title': 'سجلات التبرعات',
    'rec.sub': 'المبالغ التي دفعها المتبرعون',
    'rec.add': 'إضافة سجل',
    'rec.addTitle': 'إضافة سجل تبرع',
    'rec.editTitle': 'تعديل سجل تبرع',
    'rec.person': 'المتبرع',
    'rec.filterPerson': 'تصفية حسب المتبرع…',
    'rec.from': 'من تاريخ',
    'rec.to': 'إلى تاريخ',
    'rec.none': 'لا توجد سجلات',
    'rec.noneHint': 'أضف أول سجل تبرع.',
    'rec.totals': 'المجاميع حسب التصفية الحالية',
    'rec.totalsFor': 'إجمالي تبرعات {name}',
    'rec.count': '{n} سجل',
    'rec.added': 'تمت إضافة السجل.',
    'rec.updated': 'تم تحديث السجل.',
    'rec.deleted': 'تم حذف السجل.',
    'rec.confirmDelete': 'حذف سجل بمبلغ {amount} للمتبرع {name}؟',
    'rec.personRequired': 'اختر المتبرع.',
    'rec.amountInvalid': 'أدخل مبلغاً أكبر من 0.',
    'rec.dateRequired': 'التاريخ مطلوب.',
    'rec.by': 'بواسطة',
  },
};

function initialLang() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && dict[v]) return v;
  } catch { /* ignore */ }
  return 'ar'; // Arabic is the default language
}

let currentLang = initialLang();

/** Global translate (usable outside React, e.g. in error helpers). */
export function t(key, vars) {
  let s = dict[currentLang]?.[key] ?? dict.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

export function getLang() {
  return currentLang;
}

/** Locale for Intl formatting; Arabic keeps Latin digits for clarity. */
export function getLocale() {
  return currentLang === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
}

function applyDocument(lang) {
  const meta = LANGS.find((l) => l.code === lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = meta?.dir || 'ltr';
  document.title = dict[lang]['app.name'];
}
applyDocument(currentLang);

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(currentLang);

  const setLang = useCallback((l) => {
    currentLang = l;
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
    applyDocument(l);
    setLangState(l);
  }, []);

  useEffect(() => { applyDocument(lang); }, [lang]);

  // `t` identity changes with the language so consumers re-render
  const value = useMemo(() => ({ lang, setLang, t: (k, v) => t(k, v), dir: lang === 'ar' ? 'rtl' : 'ltr' }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function LanguageSwitch({ className = '' }) {
  const { lang, setLang } = useI18n();
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      className={`inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-100 ${className}`}
      title={t('c.language')}
    >
      {other === 'ar' ? 'ع' : 'EN'}
      <span className="hidden sm:inline">· {LANGS.find((l) => l.code === other).label}</span>
    </button>
  );
}
