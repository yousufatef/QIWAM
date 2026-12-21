export type AdminLocale = 'en' | 'ar'

export const adminCopy = {
  en: {
    shell: {
      languageTitle: 'Language', english: 'English', arabic: 'Arabic', accountMenu: 'Open account menu', profile: 'Profile',
      logoutTitle: 'Log out?', closeLogout: 'Close log out confirmation',
      logoutDescription: 'You will be logged out and redirected to the Admin sign-in page.', cancel: 'Cancel', confirmSignOut: 'Log out',
      navigation: 'Admin navigation', skip: 'Skip to content', overview: 'Overview', orders: 'Orders', departments: 'Departments',
      categories: 'Categories', brands: 'Brands', products: 'Products', inventory: 'Inventory & pricing', attributes: 'Category attributes',
      verification: 'Health & Wellness verification', delivery: 'Delivery zones', promos: 'Promotions', owner: 'Owner', staff: 'Staff',
      openNavigation: 'Open navigation', closeNavigation: 'Close navigation',
      store: 'View store', signOut: 'Log out', signingOut: 'Logging out…', language: 'العربية', languageLabel: 'Switch Admin language to Arabic',
      failed: 'The request failed.', loading: 'Loading…',
    },
    profilePage: { title: 'Profile', description: 'View your Admin account details.', name: 'Name', email: 'Email', role: 'Role', store: 'View store' },
    dashboard: {
      title: 'Catalog overview', intro: 'Manage the products, content, options, prices, and stock in your storefront.', newProduct: 'New product',
      productRecords: 'Product records', published: 'published', draft: 'in draft', variantRecords: 'Variant records', inventory: 'Open inventory and pricing',
      departmentCount: 'Departments', categoryCount: 'categories', brands: 'Brands', brandManagement: 'Open brand management',
      workflows: 'Catalog workflows', productsVariants: 'Products and variants', productsDescription: 'Create and manage products, options, prices, stock, and publication status.',
      verification: 'Health & Wellness verification', wellnessCount: 'Product records in this department: {count}. Open the evidence queue.',
      recentProducts: 'Recently updated products', product: 'Product', category: 'Category', variantCount: 'Variants', status: 'Status', action: 'Action', edit: 'Edit',
      pages: 'Dashboard product pages', previous: 'Previous', next: 'Next', noRecentProducts: 'No products have been added yet.',
    },
    error: { title: 'Catalog workspace unavailable', description: 'The workspace could not load. Try again to reconnect.', retry: 'Try again',
      notFoundTitle: 'Admin page not found', notFoundDescription: 'This page is unavailable or you do not have access.', dashboardLink: 'Return to the Admin overview' },
    routes: {
      departments: 'Departments', departmentsDescription: 'Manage the bilingual department pages and display order.',
      categories: 'Categories', categoriesDescription: 'Manage category names, descriptions, and visibility.',
      brands: 'Brands', brandsDescription: 'Create or edit the brands available to the catalog.',
      products: 'Products', productsDescription: 'Create, publish, edit, and manage owner-defined products and variants.',
      inventory: 'Inventory & pricing', inventoryDescription: 'Review stock and prices for each product option. Open an option to make changes.',
      attributes: 'Category attributes', attributesDescription: 'Configure the optional attributes offered by each category.',
      verification: 'Health & Wellness verification', verificationDescription: 'Review exact-SKU evidence before making a Health & Wellness variant available.',
      newProduct: 'New product', newBrand: 'New brand', create: 'Create', back: 'Back to',
    },
    records: {
      inventoryTitle: 'Option inventory and prices', verificationTitle: 'Products requiring verification', productsTitle: 'Catalog products',
      searchInventory: 'Search inventory', searchProducts: 'Search products', searchPlaceholder: 'Product name or option size',
      publicationStatus: 'Publication status', allStatuses: 'All statuses', published: 'Published', draft: 'Draft',
      noMatches: 'No records match these filters.', noVariants: 'No variants have been recorded yet.',
      noWellness: 'No Health & Wellness products have been added yet.', noProducts: 'No products yet. Create a product or start from a template below.',
      noBrands: 'No brands yet. Use Create to add one.',
      product: 'Product', category: 'Category', variants: 'Variants', status: 'Status', action: 'Action', sku: 'Option', price: 'Price', stock: 'Stock', state: 'State',
      unassigned: 'unassigned', unlimited: 'Unlimited', saved: 'saved', developmentFixture: 'Development fixture',
      reviewSkus: 'Review options', edit: 'Edit', editSku: 'Edit option', review: 'Review',
      pages: 'Catalog pages', previous: 'Previous', next: 'Next', version: 'Version',
      templates: 'Product templates (optional starting points)', editExisting: 'Edit existing product', startTemplate: 'Start from template',
    },
    commerce: {
      deliveryTitle: 'Delivery zones', deliveryDescription: 'Set the approved shipping fee and delivery window before enabling a governorate.',
      promotionsTitle: 'Promotions', promotionsDescription: 'Create codes or deactivate existing ones.', enabled: 'Enabled', disabled: 'Disabled',
      edit: 'Edit', editSettings: 'Edit settings', status: 'Status', action: 'Action', governorate: 'Governorate',
      deliverySaved: 'Delivery settings saved.', deliveryInvalid: 'Check the fee and delivery window, then try again.', fee: 'Fee (EGP)', minimumDays: 'Minimum days', maximumDays: 'Maximum days', enableDelivery: 'Enable delivery', saveZone: 'Save zone',
      promotionSaved: 'Promotion saved.', promotionInvalid: 'Check the promotion values and try again.', limitBelowUses: 'The limit cannot be lower than the recorded uses.',
      create: 'Create', createPromotion: 'Create promotion', noPromos: 'No promotions yet. Use Create to add one.', used: 'used', code: 'Code', discountType: 'Discount type', percentage: 'Percentage', fixed: 'Fixed (EGP)', discountValue: 'Discount value', minimumSubtotal: 'Minimum subtotal (EGP)', usageLimit: 'Usage limit', expiry: 'Expiry date and time (UTC)', enablePromotion: 'Enable promotion', savePromotion: 'Save promotion',
    },
    orders: {
      title: 'Orders', description: 'Search COD orders and manage fulfillment.', numberNamePhone: 'Number, name or phone', status: 'Status', allStatuses: 'All statuses', from: 'From (Cairo time)', through: 'Through (Cairo time)',
      filter: 'Filter orders', clear: 'Clear filters', invalidFilters: 'Some filters were invalid. Showing all orders.', order: 'order', orders: 'orders',
      caption: 'Cash on delivery orders', customer: 'Customer', placed: 'Placed', total: 'Total', empty: 'No orders match these filters.', pages: 'Order pages', previous: 'Previous', next: 'Next',
    },
    orderDetail: {
      back: 'Orders', cod: 'Cash on delivery', customerDelivery: 'Customer and delivery', name: 'Name', phone: 'Mobile', email: 'Email', address: 'Address',
      landmark: 'Landmark', deliveryNotes: 'Delivery notes', window: 'Quoted delivery window', days: 'days', snapshot: 'Order snapshot', promotion: 'Promotion',
      inventoryImpact: 'Inventory impact', sku: 'SKU', ordered: 'Ordered', deducted: 'Deducted', restored: 'Restored',
      unlimitedNotice: 'Some units were not added back because the SKU was configured with unlimited stock at cancellation.', history: 'Status history',
    },
    orderActions: {
      fulfillment: 'Fulfillment', courier: 'Courier', courierReference: 'Customer-visible courier reference', privateNotes: 'Private fulfillment notes',
      save: 'Save fulfillment', noCourier: 'No courier recorded.', available: 'Available status changes', confirm: 'Confirm order', shipped: 'Mark shipped',
      delivered: 'Mark delivered', outForDelivery: 'Mark out for delivery', cancel: 'Cancel order', updating: 'Updating order…', updated: 'Order updated.',
      cancelTitle: 'Cancel order', closeCancel: 'Close cancellation confirmation', cancelDescription: 'Cancellation is final and returns eligible units to inventory.',
      cancelReason: 'Internal cancellation reason', returned: 'All dispatched items have physically returned.', keep: 'Keep order', confirmCancel: 'Confirm cancellation',
      changed: 'The order changed. Refresh before updating it again.', invalidTransition: 'That status change is unavailable.', confirmReturn: 'Confirm the items were returned before cancelling.',
      reasonRequired: 'Enter a cancellation reason.', fulfillmentUnavailable: 'Fulfillment is closed for this order.',
      restoreFailed: 'Stock could not be restored. The order was not cancelled.', fallback: 'The order could not be updated. Try again.',
    },
    login: { back: 'Back to storefront', title: 'Admin sign-in', email: 'Email', password: 'Password', submit: 'Sign in', signing: 'Signing in…', invalid: 'The email or password is incorrect.', rateLimit: 'Too many sign-in attempts. Try again later.' },
  },
  ar: {
    shell: {
      languageTitle: 'اللغة', english: 'الإنجليزية', arabic: 'العربية', accountMenu: 'فتح قائمة الحساب', profile: 'الملف الشخصي',
      logoutTitle: 'تسجيل الخروج؟', closeLogout: 'إغلاق تأكيد تسجيل الخروج',
      logoutDescription: 'سيتم تسجيل خروجك وإعادتك إلى صفحة تسجيل الدخول للإدارة.', cancel: 'إلغاء', confirmSignOut: 'تسجيل الخروج',
      navigation: 'قائمة الإدارة', skip: 'انتقل إلى المحتوى', overview: 'نظرة عامة', orders: 'الطلبات', departments: 'الأقسام',
      categories: 'الفئات', brands: 'العلامات التجارية', products: 'المنتجات', inventory: 'المخزون والأسعار', attributes: 'سمات الفئات',
      verification: 'التحقق من منتجات الصحة والعافية', delivery: 'مناطق التوصيل', promos: 'العروض الترويجية', owner: 'المالك', staff: 'الموظف',
      openNavigation: 'فتح قائمة التنقل', closeNavigation: 'إغلاق قائمة التنقل',
      store: 'عرض المتجر', signOut: 'تسجيل الخروج', signingOut: 'جارٍ تسجيل الخروج…', language: 'English', languageLabel: 'تغيير لغة الإدارة إلى الإنجليزية',
      failed: 'تعذر إكمال الطلب.', loading: 'جارٍ التحميل…',
    },
    profilePage: { title: 'الملف الشخصي', description: 'عرض تفاصيل حساب الإدارة.', name: 'الاسم', email: 'البريد الإلكتروني', role: 'الدور', store: 'عرض المتجر' },
    dashboard: {
      title: 'نظرة عامة على الكتالوج', intro: 'أدر المنتجات والمحتوى وسجلات وحدات التخزين التي تدعم متجرك.', newProduct: 'إضافة منتج',
      productRecords: 'سجلات المنتجات', published: 'منشور', draft: 'مسودة', variantRecords: 'سجلات وحدات التخزين', inventory: 'فتح المخزون والأسعار',
      departmentCount: 'الأقسام', categoryCount: 'فئة', brands: 'العلامات التجارية', brandManagement: 'فتح إدارة العلامات التجارية',
      workflows: 'مهام الكتالوج', productsVariants: 'المنتجات ووحدات التخزين', productsDescription: 'أنشئ المنتجات ووحدات التخزين والأسعار والمخزون وحالة النشر وأدرها.',
      verification: 'التحقق من منتجات الصحة والعافية', wellnessCount: 'سجلات المنتجات في هذا القسم: {count}. افتح قائمة مستندات الإثبات.',
      recentProducts: 'المنتجات التي حُدثت مؤخراً', product: 'المنتج', category: 'الفئة', variantCount: 'وحدات التخزين', status: 'الحالة', action: 'الإجراء', edit: 'تحرير',
      pages: 'صفحات منتجات لوحة التحكم', previous: 'السابق', next: 'التالي', noRecentProducts: 'لم تتم إضافة منتجات بعد.',
    },
    error: { title: 'مساحة عمل الكتالوج غير متاحة', description: 'تعذر تحميل مساحة العمل. حاول مرة أخرى لإعادة الاتصال.', retry: 'إعادة المحاولة',
      notFoundTitle: 'صفحة الإدارة غير موجودة', notFoundDescription: 'هذه الصفحة غير متاحة أو لا تملك صلاحية الوصول إليها.', dashboardLink: 'العودة إلى نظرة الإدارة' },
    routes: {
      departments: 'الأقسام', departmentsDescription: 'أدر صفحات الأقسام ثنائية اللغة ورتب عرضها.',
      categories: 'الفئات', categoriesDescription: 'أدر أسماء الفئات وأوصافها وإمكانية ظهورها.',
      brands: 'العلامات التجارية', brandsDescription: 'أنشئ العلامات التجارية المتاحة في الكتالوج أو حررها.',
      products: 'المنتجات', productsDescription: 'أنشئ منتجات المالك ووحدات التخزين وانشرها وأدرها.',
      inventory: 'المخزون والأسعار', inventoryDescription: 'راجع المخزون المسجل والأسعار حسب رمز SKU. افتح وحدة التخزين المرتبطة لإجراء التغييرات.',
      attributes: 'سمات الفئات', attributesDescription: 'أعد السمات الاختيارية المتاحة لكل فئة.',
      verification: 'التحقق من منتجات الصحة والعافية', verificationDescription: 'راجع مستندات الإثبات الخاصة بكل SKU قبل إتاحة وحدة تخزين من منتجات الصحة والعافية.',
      newProduct: 'إضافة منتج', newBrand: 'علامة تجارية جديدة', create: 'إنشاء', back: 'العودة إلى',
    },
    records: {
      inventoryTitle: 'مخزون وحدات SKU وأسعارها', verificationTitle: 'منتجات تتطلب التحقق', productsTitle: 'منتجات الكتالوج',
      searchInventory: 'البحث في المخزون', searchProducts: 'البحث في المنتجات', searchPlaceholder: 'اسم المنتج أو مساره أو رمز SKU',
      publicationStatus: 'حالة النشر', allStatuses: 'كل الحالات', published: 'منشور', draft: 'مسودة',
      noMatches: 'لا توجد سجلات تطابق عوامل التصفية.', noVariants: 'لم يتم تسجيل وحدات تخزين بعد.',
      noWellness: 'لم تتم إضافة منتجات صحة وعافية بعد.', noProducts: 'لا توجد منتجات بعد. أنشئ منتجاً أو ابدأ من أحد القوالب أدناه.',
      noBrands: 'لا توجد علامات تجارية بعد. استخدم إنشاء لإضافة واحدة.',
      product: 'المنتج', category: 'الفئة', variants: 'وحدات التخزين', status: 'الحالة', action: 'الإجراء', sku: 'الخيار', price: 'السعر', stock: 'المخزون', state: 'الحالة',
      unassigned: 'غير معيّن', unlimited: 'غير محدود', saved: 'محفوظة', developmentFixture: 'بيانات تجريبية للتطوير',
      reviewSkus: 'مراجعة وحدات SKU', edit: 'تحرير', editSku: 'تحرير SKU', review: 'مراجعة',
      pages: 'صفحات الكتالوج', previous: 'السابق', next: 'التالي', version: 'الإصدار',
      templates: 'قوالب المنتجات (نقاط بداية اختيارية)', editExisting: 'تحرير المنتج الحالي', startTemplate: 'البدء من قالب',
    },
    commerce: {
      deliveryTitle: 'مناطق التوصيل', deliveryDescription: 'حدد رسوم الشحن المعتمدة ومدة التوصيل قبل تفعيل المحافظة.',
      promotionsTitle: 'العروض الترويجية', promotionsDescription: 'أنشئ رموزاً ترويجية أو أوقف الرموز الحالية.', enabled: 'مفعّل', disabled: 'معطّل',
      edit: 'تحرير', editSettings: 'تحرير الإعدادات', status: 'الحالة', action: 'الإجراء', governorate: 'المحافظة',
      deliverySaved: 'تم حفظ إعدادات التوصيل.', deliveryInvalid: 'تحقق من الرسوم ومدة التوصيل ثم حاول مرة أخرى.', fee: 'الرسوم (جنيه)', minimumDays: 'الحد الأدنى للأيام', maximumDays: 'الحد الأقصى للأيام', enableDelivery: 'تفعيل التوصيل', saveZone: 'حفظ المنطقة',
      promotionSaved: 'تم حفظ العرض الترويجي.', promotionInvalid: 'تحقق من بيانات العرض الترويجي ثم حاول مرة أخرى.', limitBelowUses: 'لا يمكن أن يكون الحد أقل من عدد مرات الاستخدام المسجلة.',
      create: 'إنشاء', createPromotion: 'إنشاء عرض ترويجي', noPromos: 'لا توجد عروض ترويجية بعد. استخدم إنشاء لإضافة واحد.', used: 'استخدام', code: 'الرمز', discountType: 'نوع الخصم', percentage: 'نسبة مئوية', fixed: 'مبلغ ثابت (جنيه)', discountValue: 'قيمة الخصم', minimumSubtotal: 'الحد الأدنى لقيمة المنتجات (جنيه)', usageLimit: 'حد الاستخدام', expiry: 'تاريخ ووقت الانتهاء (UTC)', enablePromotion: 'تفعيل العرض', savePromotion: 'حفظ العرض الترويجي',
    },
    orders: {
      title: 'الطلبات', description: 'ابحث عن طلبات الدفع عند الاستلام وأدر تنفيذها.', numberNamePhone: 'رقم الطلب أو الاسم أو الهاتف', status: 'الحالة', allStatuses: 'كل الحالات', from: 'من (توقيت القاهرة)', through: 'حتى (توقيت القاهرة)',
      filter: 'تصفية الطلبات', clear: 'مسح عوامل التصفية', invalidFilters: 'بعض عوامل التصفية غير صالحة. يتم عرض كل الطلبات.', order: 'طلب', orders: 'طلبات',
      caption: 'طلبات الدفع عند الاستلام', customer: 'العميل', placed: 'تاريخ الطلب', total: 'الإجمالي', empty: 'لا توجد طلبات تطابق عوامل التصفية.', pages: 'صفحات الطلبات', previous: 'السابق', next: 'التالي',
    },
    orderDetail: {
      back: 'الطلبات', cod: 'الدفع عند الاستلام', customerDelivery: 'العميل والتوصيل', name: 'الاسم', phone: 'الهاتف المحمول', email: 'البريد الإلكتروني', address: 'العنوان',
      landmark: 'علامة مميزة', deliveryNotes: 'ملاحظات التوصيل', window: 'مدة التوصيل المحددة', days: 'أيام', snapshot: 'ملخص الطلب', promotion: 'عرض ترويجي',
      inventoryImpact: 'تأثير الطلب على المخزون', sku: 'SKU', ordered: 'الكمية المطلوبة', deducted: 'المخصوم', restored: 'المعاد للمخزون',
      unlimitedNotice: 'لم تتم إعادة بعض الوحدات إلى المخزون لأن SKU كان مضبوطاً على مخزون غير محدود عند الإلغاء.', history: 'سجل الحالات',
    },
    orderActions: {
      fulfillment: 'تنفيذ الطلب', courier: 'شركة الشحن', courierReference: 'مرجع الشحنة الظاهر للعميل', privateNotes: 'ملاحظات تنفيذ خاصة',
      save: 'حفظ بيانات الشحن', noCourier: 'لم يتم تسجيل شركة شحن.', available: 'تغييرات الحالة المتاحة', confirm: 'تأكيد الطلب', shipped: 'تحديد الطلب كمرسل',
      delivered: 'تحديد الطلب كمسلّم', outForDelivery: 'تحديد الطلب في الطريق للتسليم', cancel: 'إلغاء الطلب', updating: 'جارٍ تحديث الطلب…', updated: 'تم تحديث الطلب.',
      cancelTitle: 'إلغاء الطلب', closeCancel: 'إغلاق تأكيد الإلغاء', cancelDescription: 'الإلغاء نهائي ويعيد الوحدات المؤهلة إلى المخزون.',
      cancelReason: 'سبب الإلغاء الداخلي', returned: 'تم إرجاع جميع المنتجات التي أُرسلت فعلياً.', keep: 'الإبقاء على الطلب', confirmCancel: 'تأكيد الإلغاء',
      changed: 'تغير الطلب. حدّث الصفحة قبل تعديله مرة أخرى.', invalidTransition: 'تغيير الحالة هذا غير متاح.', confirmReturn: 'أكد إرجاع المنتجات قبل الإلغاء.',
      reasonRequired: 'أدخل سبب الإلغاء.', fulfillmentUnavailable: 'لم يعد تنفيذ هذا الطلب متاحاً.',
      restoreFailed: 'تعذرت إعادة المخزون. لم يتم إلغاء الطلب.', fallback: 'تعذر تحديث الطلب. حاول مرة أخرى.',
    },
    login: { back: 'العودة إلى المتجر', title: 'تسجيل دخول الإدارة', email: 'البريد الإلكتروني', password: 'كلمة المرور', submit: 'تسجيل الدخول', signing: 'جارٍ تسجيل الدخول…', invalid: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', rateLimit: 'تجاوزت محاولات تسجيل الدخول الحد المسموح. حاول لاحقاً.' },
  },
} as const

Object.assign(adminCopy.ar.routes, {
  inventoryDescription: 'راجع المخزون والأسعار لكل خيار من خيارات المنتج وافتح الخيار لتعديله.',
})
Object.assign(adminCopy.ar.records, {
  inventoryTitle: 'المخزون وأسعار الخيارات',
  searchPlaceholder: 'اسم المنتج أو حجم الخيار',
  sku: 'الخيار',
  reviewSkus: 'مراجعة الخيارات',
  editSku: 'تحرير الخيار',
})

const uiTextAr: Record<string, string> = {
  Status: 'الحالة',
  Action: 'الإجراء',
  More: 'المزيد',
  'More actions': 'إجراءات إضافية',
  'Brand information': 'معلومات العلامة التجارية',
  'Category information': 'معلومات الفئة',
  'Department information': 'معلومات القسم',
  Create: 'إنشاء',
  'This field is required.': 'هذا الحقل مطلوب.',
  'Please enter this field in English.': 'يرجى إدخال هذا الحقل بالإنجليزية.',
  'يرجى إدخال هذا الحقل بالعربية.': 'يرجى إدخال هذا الحقل بالعربية.',
  'Select a category': 'اختر الفئة', 'Choose a category.': 'اختر فئة.', 'Choose a valid category.': 'اختر فئة صالحة.',
  'Add a main product image before publishing.': 'أضف صورة رئيسية للمنتج قبل نشره.',
  'Add at least one product option.': 'أضف خيارًا واحدًا للمنتج على الأقل.',
  'Choose a flavor.': 'اختر نكهة.', 'Complete the required option details.': 'أكمل تفاصيل الخيار المطلوبة.',
  'Enter the number of items in this option.': 'أدخل عدد القطع في هذا الخيار.',
  'Has errors': 'به أخطاء', Complete: 'مكتمل', 'Not started': 'لم يبدأ',
  'required fields missing': 'حقول مطلوبة غير مكتملة', 'Go to first missing field': 'الانتقال إلى أول حقل ناقص', errors: 'أخطاء',
  'No images yet. The first image is used as the main image.': 'لا توجد صور بعد. ستُستخدم الصورة الأولى كصورة رئيسية للمنتج.',
  'Complete the required product fields to publish.': 'أكمل حقول المنتج المطلوبة قبل النشر.',
  'Complete the required product fields to save.': 'أكمل حقول المنتج المطلوبة قبل الحفظ.',
  'No unsaved changes.': 'لا توجد تغييرات غير محفوظة.',
  'Save draft': 'حفظ المسودة',
  'Publish product': 'نشر المنتج',
  'View on storefront': 'عرض في المتجر',
  'Storefront listing is unavailable. Check the category, department, and SKU eligibility.': 'المنتج غير ظاهر في المتجر حالياً. تحقق من الفئة والقسم وأهلية وحدات التخزين.',
  'Drafts stay in the dashboard. Publish a ready product to show it in the store.': 'تبقى المسودات في لوحة التحكم. انشر المنتج بعد استيفاء المتطلبات ليظهر في المتجر.',
  'The category and department must both be active.': 'يجب تفعيل الفئة والقسم.',
  'Choose a catalog brand or leave the brand empty.': 'اختر علامة تجارية من الكتالوج أو اترك الحقل فارغاً.',
  'Upload a product image or enter its HTTPS URL.': 'ارفع صورة للمنتج أو أدخل رابطها بصيغة HTTPS.',
  'Cover image': 'صورة الغلاف',
  Apply: 'تطبيق',
  Availability: 'التوفر',
  'In stock': 'متوفر',
  'Out of stock': 'نفد المخزون',
  'Up to 12 images': 'حتى 12 صورة',
  'Drag and drop cover image here, or click to upload': 'اسحب صورة الغلاف وأفلتها هنا، أو انقر للرفع',
  'Drag and drop images here, or click to upload': 'اسحب الصور وأفلتها هنا، أو انقر للرفع',
  Filter: 'تصفية',
  'Search records': 'البحث في السجلات',
  Cancel: 'إلغاء',
  Delete: 'حذف',
  Deactivate: 'إيقاف',
  'Clear assignments': 'مسح التعيينات',
  'Delete product?': 'حذف المنتج؟',
  'This permanently deletes the product and its variants. Products with order history cannot be deleted.': 'سيؤدي ذلك إلى حذف المنتج ووحدات التخزين نهائياً. لا يمكن حذف المنتجات المرتبطة بسجل طلبات.',
  'Delete brand?': 'حذف العلامة التجارية؟',
  'Brands referenced by products cannot be deleted. Reassign or remove those products first.': 'لا يمكن حذف العلامات التجارية المرتبطة بمنتجات. أعد تعيين هذه المنتجات أو احذفها أولاً.',
  'Deactivate this record?': 'إيقاف هذا السجل؟',
  'This keeps the record but hides it from the storefront. You can reactivate it later.': 'سيبقى السجل محفوظاً لكنه سيختفي من المتجر. يمكنك إعادة تفعيله لاحقاً.',
  'Clear category attributes?': 'مسح سمات الفئة؟',
  'Assignments cannot be cleared while products use these attributes.': 'لا يمكن مسح التعيينات ما دامت المنتجات تستخدم هذه السمات.',
  'Deactivate delivery zone?': 'إيقاف منطقة التوصيل؟',
  'Existing orders keep their saved delivery details.': 'ستحتفظ الطلبات الحالية بتفاصيل التوصيل المحفوظة.',
  'Delete promotion?': 'حذف العرض الترويجي؟',
  'Promotions with uses or order history cannot be deleted.': 'لا يمكن حذف العروض التي استُخدمت أو ارتبطت بسجل طلبات.',
  'Product added successfully.': 'تمت إضافة المنتج بنجاح.',
  'Promotion added successfully.': 'تمت إضافة العرض الترويجي بنجاح.',
  'Record added successfully.': 'تمت إضافة السجل بنجاح.',
  Inactive: 'غير نشط',
  Brands: 'العلامات التجارية',
  'Taxonomy records': 'سجلات التصنيفات',
  'Catalog CSV import preview': 'معاينة استيراد ملف الكتالوج CSV',
  'Admin sign-in': 'تسجيل دخول الإدارة', Email: 'البريد الإلكتروني', Password: 'كلمة المرور', 'Sign in': 'تسجيل الدخول', 'Sign out': 'تسجيل الخروج',
  'Catalog management': 'إدارة الكتالوج', 'Approved assortment templates': 'قوالب التشكيلة المعتمدة', Edit: 'تحرير', 'New product': 'إضافة منتج',
  'Departments and categories': 'الأقسام والفئات', 'Save display settings': 'حفظ إعدادات العرض', Published: 'منشور', Draft: 'مسودة', Category: 'الفئة', 'Product type': 'نوع المنتج', 'Product slug': 'مسار المنتج',
  Brand: 'العلامة التجارية', 'Brand display name': 'اسم العلامة التجارية للعرض', 'Save brand': 'حفظ العلامة التجارية', Attributes: 'السمات', 'Save assignments': 'حفظ التعيينات', 'SKU verification': 'التحقق من SKU', 'Submit evidence': 'إرسال مستندات الإثبات', 'Approve verification': 'اعتماد التحقق', 'Reject verification': 'رفض التحقق', 'Save product': 'حفظ المنتج', 'Saved.': 'تم الحفظ.',
  Variant: 'وحدة التخزين', Variants: 'وحدات التخزين', 'Add variant': 'إضافة وحدة تخزين', Remove: 'إزالة', Active: 'نشط', SKU: 'SKU', 'Net content': 'صافي المحتوى', Unit: 'الوحدة', 'Units per pack': 'عدد الوحدات في العبوة', Flavor: 'النكهة', Scent: 'الرائحة', 'Current selling price (EGP)': 'سعر البيع الحالي (جنيه)', 'Original price before discount (EGP, optional)': 'السعر الأصلي قبل الخصم (جنيه، اختياري)', Stock: 'المخزون', 'Unlimited stock': 'مخزون غير محدود', 'Serving size': 'حجم الحصة', 'Servings per container': 'عدد الحصص في العبوة', 'Display order': 'ترتيب العرض', 'Best-before date': 'تاريخ الأفضل قبل', 'Label facts': 'حقائق الملصق', 'Use shared product label facts': 'استخدام حقائق ملصق المنتج المشتركة', 'Add fact': 'إضافة حقيقة', 'Label fact': 'حقيقة الملصق', Amount: 'الكمية', Select: 'اختر', None: 'لا يوجد', Yes: 'نعم', No: 'لا', English: 'الإنجليزية', Arabic: 'العربية', Images: 'الصور', 'Image URL': 'رابط الصورة', 'Add image': 'إضافة صورة', 'Image description': 'وصف الصورة', 'Shopping goals': 'أهداف التسوق', Featured: 'مميز', Imported: 'مستورد', Vegan: 'نباتي', Country: 'بلد المنشأ', Title: 'العنوان', Description: 'الوصف', Subtitle: 'العنوان الفرعي', Badge: 'شارة', Ingredients: 'المكونات', Directions: 'طريقة الاستخدام', Warnings: 'التحذيرات', Texture: 'القوام', 'Skin feel': 'ملمس البشرة', 'Intended use': 'الاستخدام المقصود', 'Vitamin C evidence': 'مستندات إثبات فيتامين C', 'Form on SKU label': 'الشكل على ملصق SKU', 'Concentration (%)': 'التركيز (%)', 'Stability evidence': 'مستندات إثبات الثبات', 'Claims evidence': 'مستندات إثبات الادعاءات', 'The request failed.': 'تعذر إكمال الطلب.', 'Review saved.': 'تم حفظ المراجعة.', 'Pending review': 'قيد المراجعة', Approved: 'معتمد', Rejected: 'مرفوض', 'Approval no longer matches this SKU.': 'لم تعد الموافقة مطابقة لوحدة SKU هذه.',
  'Egyptian product classification': 'تصنيف المنتج المصري', 'Registration or authorization reference': 'مرجع التسجيل أو الترخيص', 'Exact Egyptian-market label evidence': 'إثبات ملصق المنتج المطابق للسوق المصري', 'Verified warnings': 'التحذيرات التي تم التحقق منها', 'Permitted claims': 'الادعاءات المسموح بها', 'Qiwam sales channel eligibility evidence': 'إثبات أهلية البيع عبر قنوات قوام', 'Additional evidence': 'مستندات إثبات إضافية',
  'Bilingual product content': 'محتوى المنتج باللغتين', 'Visibility and merchandising': 'الظهور والتسويق', 'Shared label information': 'معلومات الملصق المشتركة', 'Product media': 'وسائط المنتج', 'Fields needing attention': 'حقول تحتاج إلى مراجعة', 'Check these fields': 'تحقق من هذه الحقول', 'Unsaved changes': 'تغييرات غير محفوظة', 'Saving…': 'جارٍ الحفظ…',
  'Product readiness': 'جاهزية المنتج', 'Publication requires at least one eligible active variant.': 'يتطلب النشر وجود وحدة تخزين نشطة واحدة مؤهلة على الأقل.', 'Required attributes missing': 'السمات المطلوبة غير مكتملة', 'Set each SKU, pack, price and stock directly below. Health & Wellness variants still require owner approval.': 'أدخل بيانات كل SKU والعبوة والسعر والمخزون أدناه. لا تزال وحدات منتجات الصحة والعافية تتطلب اعتماد المالك.', 'Product identity': 'بيانات المنتج الأساسية', 'Product templates (optional starting points)': 'قوالب المنتجات (نقاط بداية اختيارية)', 'Shared product label facts': 'حقائق ملصق المنتج المشتركة',
  'Remove this unsaved variant from the product?': 'هل تريد إزالة وحدة التخزين غير المحفوظة من المنتج؟', 'Remove this label fact?': 'هل تريد إزالة حقيقة الملصق هذه؟', 'Remove this image and its descriptions?': 'هل تريد إزالة هذه الصورة وأوصافها؟',
  'Field updated. Save again to check the remaining values.': 'تم تحديث الحقل. احفظ مرة أخرى للتحقق من بقية القيم.', 'Complete the missing SKU, pack, price and stock fields, or remove the unfinished editor row before saving.': 'أكمل حقول SKU والعبوة والسعر والمخزون الناقصة، أو أزل صف التحرير غير المكتمل قبل الحفظ.', 'Vitamin C evidence approved.': 'تم اعتماد مستندات إثبات فيتامين C.', 'Vitamin C approval withdrawn.': 'تم سحب اعتماد فيتامين C.', 'Assignments were saved. Refresh this page to load the latest settings.': 'تم حفظ التعيينات. حدّث الصفحة لتحميل أحدث الإعدادات.',
  'Evidence is private. An owner must approve the current SKU before it can be made available.': 'مستندات الإثبات خاصة. يجب على المالك اعتماد SKU الحالي قبل إتاحته.', 'Open product editor': 'فتح محرر المنتج', 'Add and save an inactive SKU before submitting evidence.': 'أضف SKU غير نشط واحفظه قبل إرسال مستندات الإثبات.', 'Open SKU verification': 'فتح التحقق من SKU',
  'Development-only regulatory fixture. No commercial or regulatory approval was granted.': 'بيانات تنظيمية تجريبية للتطوير فقط. لم يصدر أي اعتماد تجاري أو تنظيمي.', 'Current for demo only': 'ساري للعرض التجريبي فقط', 'Inactive or stale fixture': 'بيانات تجريبية غير نشطة أو قديمة',
  'Brand slug': 'مسار العلامة التجارية', 'Choose a brand to edit': 'اختر علامة تجارية لتحريرها', 'Create a new brand': 'إنشاء علامة تجارية جديدة', 'Remove fact': 'إزالة الحقيقة', 'Remove image': 'إزالة الصورة',
  'exact pack amount and unit': 'كمية العبوة ووحدتها بدقة', 'confirmed stock': 'تأكيد المخزون', 'Missing information': 'معلومات ناقصة',
  'An HTTPS image URL is required': 'يجب إدخال رابط صورة باستخدام HTTPS.', 'Pack count must be a whole number': 'يجب أن يكون عدد العبوات عدداً صحيحاً.',
  'Both taxonomy names are required': 'يجب إدخال اسمي التصنيف باللغتين.', 'Both brand names are required': 'يجب إدخال اسمي العلامة التجارية باللغتين.',
  'Save the exact SKU as inactive before submitting evidence. After approval, activate the SKU and publish the product.': 'احفظ SKU المطابق كغير نشط قبل إرسال مستندات الإثبات. بعد الاعتماد، فعّل SKU وانشر المنتج.',
  'Evidence expiry date': 'تاريخ انتهاء مستندات الإثبات', 'You have unsaved catalog changes. Leave this page and discard them?': 'لديك تغييرات كتالوج غير محفوظة. هل تريد مغادرة الصفحة والتخلص منها؟',
  'Awaiting owner review. Check the exact SKU label and both supporting references before approving.': 'بانتظار مراجعة المالك. تحقق من ملصق SKU المطابق ومرجعي الإثبات قبل الاعتماد.',
  'Development example. Public Vitamin C claims are withheld.': 'مثال تطويري. تم إخفاء ادعاءات فيتامين C العامة.', 'Save SKU changes before reviewing this evidence.': 'احفظ تغييرات SKU قبل مراجعة مستندات الإثبات.',
  'Approved for public display for this SKU.': 'تم اعتماد العرض العام لوحدة SKU هذه.', 'Withdraw Vitamin C approval': 'سحب اعتماد فيتامين C', 'Approve Vitamin C for this SKU': 'اعتماد فيتامين C لوحدة SKU هذه',
  'The request failed. ·': 'تعذر إكمال الطلب. ·', 'INVALID_LOGIN': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'LOGIN_RATE_LIMIT': 'تجاوزت محاولات تسجيل الدخول الحد المسموح. حاول لاحقاً.',
  'Export the current catalog as one product row per SKU. Edit the product and variant JSON cells, keep the IDs and versions, then preview before applying. Health & Wellness approvals are managed separately and are never changed by CSV import.': 'صدّر الكتالوج الحالي بحيث يحتوي كل SKU على صف منتج. حرر خلايا JSON للمنتج ووحدات التخزين مع الإبقاء على المعرّفات والإصدارات، ثم عاين الملف قبل تطبيقه. تتم إدارة اعتمادات منتجات الصحة والعافية بشكل منفصل ولا يغيّرها استيراد CSV.',
  'Catalog CSV import and export': 'استيراد وتصدير الكتالوج بصيغة CSV', 'Export catalog CSV': 'تصدير الكتالوج بصيغة CSV', 'Import catalog CSV': 'استيراد الكتالوج بصيغة CSV', 'Catalog CSV must be under 8 MB.': 'يجب أن يكون حجم ملف الكتالوج CSV أقل من 8 ميغابايت.', 'Preview valid for': 'المعاينة صالحة لـ', 'CSV import complete': 'تم استيراد', 'Catalog CSV import failed.': 'تعذر استيراد ملف الكتالوج CSV.', 'Checking…': 'جارٍ التحقق…', 'Preview import': 'معاينة الاستيراد', 'Apply import': 'تطبيق الاستيراد',
}

const adminExtraAr: Record<string, string> = {
  'Step': 'الخطوة', 'of': 'من', 'Back': 'رجوع', 'Continue': 'متابعة', 'Save as draft': 'حفظ كمسودة',
  'Untitled product': 'منتج بلا اسم', 'Product creation steps': 'خطوات إنشاء المنتج',
  'Move an image to position 1 to make it the main image.': 'انقل الصورة إلى الموضع 1 لتصبح الصورة الرئيسية.',
  'Product editing steps': 'خطوات تعديل المنتج', 'Update the product name, category, and images.': 'حدّث اسم المنتج وفئته وصوره.',
  'Review your changes and save the product.': 'راجع تغييراتك واحفظ المنتج.', 'Save changes': 'حفظ التغييرات',
  'Choose an image file to upload.': 'اختر ملف صورة لرفعه.',
  'Product basics': 'أساسيات المنتج', 'Options & pricing': 'الخيارات والأسعار', 'Review & publish': 'المراجعة والنشر',
  'Start with the name, category, and main image.': 'ابدأ باسم المنتج وفئته وصورته الرئيسية.',
  'Set a price and available stock for each option.': 'حدد السعر والمخزون المتاح لكل خيار.',
  'Check the product and its options before publishing.': 'راجع المنتج وخياراته قبل النشر.',
  'The first image is used as the main product image.': 'تُستخدم الصورة الأولى كصورة رئيسية للمنتج.',
  'For packaged products, include the size and unit in the option label, for example 200 mL or 1 kg.': 'للمنتجات المعبأة، اكتب الحجم ووحدته في اسم الخيار، مثل 200 مل أو 1 كجم.',
  'Default option label': 'اسم الخيار الافتراضي', 'Option label': 'اسم الخيار', 'For example, 200 mL': 'مثال: 200 مل',
  'Add another option': 'إضافة خيار آخر', 'Remove option': 'إزالة الخيار', 'Add a product image to continue.': 'أضف صورة للمنتج للمتابعة.',
  'Enter the product name in at least one language.': 'أدخل اسم المنتج بلغة واحدة على الأقل.',
  'Enter an option label.': 'أدخل اسم الخيار.', 'Enter a price greater than zero.': 'أدخل سعرًا أكبر من صفر.',
  'Enter the available stock.': 'أدخل كمية المخزون المتاحة.', 'Enter a size and unit, such as 200 mL or 1 kg.': 'أدخل الحجم والوحدة، مثل 200 مل أو 1 كجم.',
  'To publish, complete these items': 'أكمل هذه المتطلبات للنشر', 'Fix options': 'تعديل الخيارات',
  'Fix product basics': 'تعديل أساسيات المنتج', 'Save draft and complete details': 'حفظ المسودة واستكمال التفاصيل',
  'Required category detail': 'تفصيل مطلوب للفئة', 'Add the option size or required choice.': 'أدخل حجم الخيار أو الاختيار المطلوب.',
  'Add the number of items in this option.': 'أدخل عدد الوحدات في هذا الخيار.',
  'Add serving size and servings in product details.': 'أدخل حجم الحصة وعدد الحصص في تفاصيل المنتج.',
  'Choose a flavor in product details.': 'اختر النكهة في تفاصيل المنتج.',
  'Complete the required label facts in product details.': 'أكمل بيانات الملصق المطلوبة في تفاصيل المنتج.',
  'Complete the product use details in product editing.': 'أكمل تفاصيل استخدام المنتج في صفحة التحرير.',
  'Complete the required category details in product editing.': 'أكمل تفاصيل الفئة المطلوبة في صفحة تحرير المنتج.',
  'At least one active option has a price and available stock': 'يجب تفعيل خيار واحد على الأقل وتحديد سعر ومخزون متاح له',
  'Required product details are complete': 'اكتملت تفاصيل المنتج المطلوبة',
  'Product name is provided in English and Arabic': 'اسم المنتج متوفر بالإنجليزية والعربية',
  'Product description is provided in English and Arabic': 'وصف المنتج متوفر بالإنجليزية والعربية',
  'Health & Wellness options have owner approval': 'خيارات الصحة والعافية معتمدة من المالك',
  'Vitamin C claims have owner approval': 'ادعاءات فيتامين C معتمدة من المالك',
  'Fix this': 'إصلاح', 'Option': 'الخيار', 'Default option': 'الخيار الافتراضي', 'Product option': 'خيار المنتج',
  'Basic information': 'المعلومات الأساسية', 'Product name and description': 'اسم المنتج والوصف',
  'Additional product details (optional)': 'تفاصيل إضافية للمنتج (اختيارية)', 'Optional category details': 'تفاصيل اختيارية للفئة',
  'Save option changes before reviewing this evidence.': 'احفظ تغييرات الخيار قبل مراجعة المستندات',
  'Approved for public display for this option.': 'تم اعتماد عرض هذا الخيار للعامة',
  'Awaiting owner review. Check the product label and both supporting references before approving.': 'بانتظار مراجعة المالك. تحقق من ملصق المنتج والمصدرين الداعمين قبل الاعتماد',
  'Approve Vitamin C for this option': 'اعتماد فيتامين C لهذا الخيار',
  'Open Health & Wellness review': 'فتح مراجعة الصحة والعافية',
  'Evidence is private. An owner must approve each Health & Wellness option before it can be made available.': 'المستندات خاصة. يجب أن يعتمد المالك كل خيار للصحة والعافية قبل إتاحته',
  'Add and save an inactive option before submitting evidence.': 'أضف خيارًا غير نشط واحفظه قبل إرسال المستندات',
  'Storefront listing is unavailable. Check that the category and department are active.': 'المنتج غير متاح في المتجر. تحقق من تفعيل الفئة والقسم',
  'Ready for commercial publication': 'جاهز للنشر التجاري',
  'Not ready for commercial publication': 'غير جاهز للنشر التجاري',
  'Bilingual product name and description': 'اسم المنتج ووصفه متوفران باللغتين',
  'Existing brand selected': 'تم اختيار علامة تجارية مسجلة',
  'Secure image with English and Arabic alt text': 'صورة آمنة مع وصف بديل بالعربية والإنجليزية',
  'Active SKU has positive price and available stock': 'رمز SKU نشط بسعر موجب ومخزون متاح',
  'Category and SKU requirements are valid': 'متطلبات الفئة وSKU مستوفاة',
  'Exact SKU approvals are current': 'اعتمادات SKU المحددة سارية',
  'Demo fixtures are not approved for commercial publication': 'بيانات العرض التجريبية غير معتمدة للنشر التجاري',
  'Category rules need attention': 'تحتاج قواعد الفئة إلى مراجعة',
  'Upload image': 'رفع صورة',
  'Uploading image…': 'جارٍ رفع الصورة…',
  'Image uploaded. Save the form to keep it.': 'تم رفع الصورة. احفظ النموذج للاحتفاظ بها.',
  'JPG, PNG or WebP. Maximum size 4 MB.': 'الأنواع المسموحة JPG وPNG وWebP، بحد أقصى 4 ميغابايت.',
  'Image exceeds the 4 MB limit.': 'حجم الصورة يتجاوز الحد الأقصى البالغ 4 ميغابايت.',
  'Move image earlier': 'نقل الصورة إلى موضع أسبق',
  'Move image later': 'نقل الصورة إلى موضع تالٍ',
  Change: 'تغيير',
  Image: 'صورة',
  'Add cover image': 'إضافة صورة الغلاف',
}

const mediaErrors: Record<string, { en: string; ar: string }> = {
  DEMO_MEDIA_RESERVED: {
    en: 'Demo brands and images are reserved for sample products. Choose a catalog brand or replace the sample image in the highlighted fields.',
    ar: 'العلامات التجارية والصور التجريبية مخصصة للمنتجات النموذجية. اختر علامة من الكتالوج أو استبدل الصورة التجريبية في الحقول المحددة.',
  },
  MEDIA_PROVIDER_UNAVAILABLE: { en: 'Image uploads are not configured.', ar: 'رفع الصور غير مُعدّ حالياً.' },
  MEDIA_FILE_TOO_LARGE: { en: 'Choose an image smaller than 4 MB.', ar: 'اختر صورة يقل حجمها عن 4 ميغابايت.' },
  MEDIA_INVALID_IMAGE: { en: 'Choose a valid JPG, PNG, or WebP image.', ar: 'اختر صورة صالحة بصيغة JPG أو PNG أو WebP.' },
  MEDIA_UPLOAD_FAILED: { en: 'The image could not be uploaded. Try again.', ar: 'تعذر رفع الصورة. حاول مرة أخرى.' },
  MEDIA_REGISTRATION_FAILED: { en: 'The uploaded image could not be registered. Try again.', ar: 'تعذر تسجيل الصورة المرفوعة. حاول مرة أخرى.' },
  MEDIA_ASSET_INVALID: { en: 'This image reference is not valid.', ar: 'مرجع الصورة غير صالح.' },
  MEDIA_ASSET_UNAVAILABLE: { en: 'This image is no longer available. Upload it again.', ar: 'لم تعد هذه الصورة متاحة. أعد رفعها.' },
}

const recordErrors: Record<string, { en: string; ar: string }> = {
  PRODUCT_IN_USE: {
    en: 'This product has order or verification history. Deactivate the product in the editor to remove it from sale.',
    ar: 'لهذا المنتج سجل طلبات أو تحقق. أوقف نشره من محرّر المنتج لإزالته من البيع.',
  },
  VARIANT_IN_USE: { en: 'Archive this variant to preserve its order or approval history.', ar: 'أرشف هذا المتغير للحفاظ على سجل طلباته أو موافقاته.' },
  TAXONOMY_IN_USE: { en: 'Move the linked categories or products before deleting this record.', ar: 'انقل الفئات أو المنتجات المرتبطة قبل حذف هذا السجل.' },
  CATALOG_SLUG_IN_USE: { en: 'This slug is already reserved. Choose another.', ar: 'هذا الرابط المختصر مستخدم. اختر رابطًا آخر.' },
  CATEGORY_TYPE_IN_USE: { en: 'Reassign the linked products before deleting this type.', ar: 'أعد تعيين المنتجات المرتبطة قبل حذف هذا النوع.' },
  CATEGORY_TYPE_REQUIRED: { en: 'This type is required and cannot be removed or recreated.', ar: 'هذا النوع مطلوب ولا يمكن حذفه أو إعادة إنشائه.' },
  ATTRIBUTE_IN_USE: { en: 'Unassign this attribute before deleting it.', ar: 'ألغِ تعيين هذه السمة قبل حذفها.' },
  ATTRIBUTE_KIND_IN_USE: { en: 'Unassign this attribute before changing its data type.', ar: 'ألغِ تعيين هذه السمة قبل تغيير نوع بياناتها.' },
  ATTRIBUTE_VALUE_EXISTS: { en: 'An option already uses this code.', ar: 'يوجد خيار يستخدم هذا الرمز بالفعل.' },
  ATTRIBUTE_VALUE_REQUIRED: { en: 'This select field needs at least one option. Add a replacement before deleting this one.', ar: 'يحتاج حقل الاختيار إلى خيار واحد على الأقل. أضف بديلًا قبل حذف هذا الخيار.' },
  ATTRIBUTE_CHOICES_UNAVAILABLE: { en: 'Only select and multi-select fields can have allowed options.', ar: 'يمكن إضافة الخيارات إلى حقول الاختيار والاختيار المتعدد فقط.' },
  ASSIGNMENT_EXISTS: { en: 'This attribute is already assigned for that scope.', ar: 'هذه السمة معيّنة بالفعل لهذا النطاق.' },
  ATTRIBUTE_VALUES_IN_USE: { en: 'Update the listed records before removing their current values or options.', ar: 'حدّث السجلات المذكورة قبل إزالة قيمها أو خياراتها الحالية.' },
  UNPUBLISH_BEFORE_WELLNESS_MOVE: { en: 'Unpublish the affected products before moving them into Health & Wellness.', ar: 'ألغِ نشر المنتجات المعنية قبل نقلها إلى الصحة والعافية.' },
  PROTECTED_PRODUCT_CLASSIFICATION: { en: 'This product must retain its existing review classification.', ar: 'يجب أن يحتفظ هذا المنتج بتصنيفه الحالي للمراجعة.' },
  BRAND_IN_USE: {
    en: 'This brand is assigned to products and cannot be deleted.',
    ar: 'هذه العلامة التجارية مرتبطة بمنتجات ولا يمكن حذفها.',
  },
  ATTRIBUTES_IN_USE: {
    en: 'Products still use one or more of these attributes.',
    ar: 'لا تزال بعض المنتجات تستخدم سمة واحدة أو أكثر من هذه السمات.',
  },
  PROMOTION_IN_USE: {
    en: 'This promotion has usage or order history and cannot be deleted.',
    ar: 'للعرض الترويجي استخدام أو سجل طلبات ولا يمكن حذفه.',
  },
  RECORD_IN_USE: {
    en: 'This record is still referenced and cannot be deleted.',
    ar: 'لا يزال هذا السجل مرتبطاً بسجلات أخرى ولا يمكن حذفه.',
  },
  DEMO_CATALOG_FIXTURE_READ_ONLY: {
    en: 'Development fixtures are read-only and cannot be deleted.',
    ar: 'بيانات التطوير للقراءة فقط ولا يمكن حذفها.',
  },
}

export function translateAdmin(locale: AdminLocale, value: string): string {
  if (locale === 'en') return value
  if (value === 'Please enter this field in English.') return 'يرجى إدخال هذا الحقل بالإنجليزية.'
  if (value === 'يرجى إدخال هذا الحقل بالعربية.') return value
  const extra = adminExtraAr[value]
  if (extra) return extra
  const translated = uiTextAr[value]
  if (translated) return translated
  if (value === 'Back to storefront') return 'العودة إلى المتجر'
  if (value === 'The email or password is incorrect.') return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  if (value === 'Too many sign-in attempts. Try again later.') return 'تجاوزت محاولات تسجيل الدخول الحد المسموح. حاول لاحقاً.'
  if (value === 'products. Review before applying.') return 'منتجات. راجعها قبل التطبيق.'
  if (value === 'products.') return 'منتجات.'
  return value
}

export function translateAdminError(locale: AdminLocale, value: string): string {
  const code = value.match(/^[A-Z_]+/)?.[0] ?? value
  const detail = value.includes(' · ') ? value.slice(value.indexOf(' · ') + 3) : ''
  if (code === 'PUBLICATION_NOT_READY') {
    const message = locale === 'ar' ? 'استكمل متطلبات النشر.' : 'Complete the publication requirements.'
    return [message, ...detail.split(', ').filter(Boolean).map(item => translateAdmin(locale, item))].join(' · ')
  }
  const mediaError = mediaErrors[code]
  if (mediaError) return mediaError[locale]
  const recordError = recordErrors[code]
  if (recordError) return [recordError[locale], detail].filter(Boolean).join(' · ')
  if (locale === 'en') return value
  const translated = translateAdmin(locale, value)
  if (translated !== value) return translated
  return 'تعذر إكمال الطلب. تحقق من البيانات وحاول مرة أخرى.'
}

export function translateAdminPath(locale: AdminLocale, path: string): string {
  if (locale === 'en') return path
  const parts: Record<string, string> = {
    product: 'المنتج', variants: 'وحدات التخزين', sku: 'رمز SKU', pack: 'العبوة', amount: 'الكمية', unit: 'الوحدة',
    price: 'السعر', stock: 'المخزون', category: 'الفئة', type: 'النوع', brand: 'العلامة التجارية', attributes: 'السمات', title: 'العنوان',
    description: 'الوصف', images: 'الصور', url: 'الرابط', sortOrder: 'ترتيب العرض', compareAt: 'السعر قبل الخصم',
    bestBefore: 'الأفضل قبل', facts: 'حقائق الملصق', servings: 'عدد الحصص', vitaminCEvidence: 'مستندات فيتامين C',
  }
  return path.split('.').map(part => /^\d+$/.test(part) ? String(Number(part) + 1) : parts[part] ?? part).join(' · ')
}
