CREATE TABLE "catalog_attribute_definitions" (
	"code" text PRIMARY KEY NOT NULL,
	"label" jsonb NOT NULL,
	"kind" text NOT NULL,
	"choices" jsonb,
	"unit" text
);
--> statement-breakpoint
CREATE TABLE "catalog_category_attributes" (
	"category" text NOT NULL,
	"attribute" text NOT NULL,
	"scope" text NOT NULL,
	"required" boolean NOT NULL,
	"sortOrder" integer NOT NULL,
	CONSTRAINT "catalog_category_attributes_category_attribute_scope_pk" PRIMARY KEY("category","attribute","scope"),
	CONSTRAINT "catalog_attribute_scope" CHECK ("catalog_category_attributes"."scope" in ('product', 'variant'))
);
--> statement-breakpoint
CREATE TABLE "catalog_category_definitions" (
	"code" text PRIMARY KEY NOT NULL,
	"department" text NOT NULL,
	"label" jsonb NOT NULL,
	"intro" jsonb,
	"image" jsonb,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"policy" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_category_types" (
	"category" text NOT NULL,
	"code" text NOT NULL,
	"label" jsonb NOT NULL,
	CONSTRAINT "catalog_category_types_category_code_pk" PRIMARY KEY("category","code")
);
--> statement-breakpoint
CREATE TABLE "catalog_departments" (
	"code" text PRIMARY KEY NOT NULL,
	"label" jsonb NOT NULL,
	"intro" jsonb,
	"image" jsonb,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_slugs" (
	"kind" text NOT NULL,
	"slug" text NOT NULL,
	"department" text,
	"category" text,
	"brand" text,
	"canonical" boolean DEFAULT true NOT NULL,
	CONSTRAINT "catalog_slugs_kind_slug_pk" PRIMARY KEY("kind","slug"),
	CONSTRAINT "catalog_slug_owner" CHECK (num_nonnulls("catalog_slugs"."department", "catalog_slugs"."category", "catalog_slugs"."brand") = 1 and
    (("catalog_slugs"."kind" = 'department' and "catalog_slugs"."department" is not null) or
     ("catalog_slugs"."kind" = 'category' and "catalog_slugs"."category" is not null) or
     ("catalog_slugs"."kind" = 'brand' and "catalog_slugs"."brand" is not null)))
);
--> statement-breakpoint
ALTER TABLE "catalog_brands" ADD COLUMN "logoImage" jsonb;--> statement-breakpoint
ALTER TABLE "catalog_brands" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_category_attributes" ADD CONSTRAINT "catalog_category_attributes_category_catalog_category_definitions_code_fk" FOREIGN KEY ("category") REFERENCES "public"."catalog_category_definitions"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_category_attributes" ADD CONSTRAINT "catalog_category_attributes_attribute_catalog_attribute_definitions_code_fk" FOREIGN KEY ("attribute") REFERENCES "public"."catalog_attribute_definitions"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_category_definitions" ADD CONSTRAINT "catalog_category_definitions_department_catalog_departments_code_fk" FOREIGN KEY ("department") REFERENCES "public"."catalog_departments"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_category_types" ADD CONSTRAINT "catalog_category_types_category_catalog_category_definitions_code_fk" FOREIGN KEY ("category") REFERENCES "public"."catalog_category_definitions"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_slugs" ADD CONSTRAINT "catalog_slugs_department_catalog_departments_code_fk" FOREIGN KEY ("department") REFERENCES "public"."catalog_departments"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_slugs" ADD CONSTRAINT "catalog_slugs_category_catalog_category_definitions_code_fk" FOREIGN KEY ("category") REFERENCES "public"."catalog_category_definitions"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_slugs" ADD CONSTRAINT "catalog_slugs_brand_catalog_brands_slug_fk" FOREIGN KEY ("brand") REFERENCES "public"."catalog_brands"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_category_attribute_idx" ON "catalog_category_attributes" USING btree ("attribute");--> statement-breakpoint
CREATE INDEX "catalog_category_department_idx" ON "catalog_category_definitions" USING btree ("department");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_department_slug_canonical" ON "catalog_slugs" USING btree ("department") WHERE "catalog_slugs"."canonical";--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_category_slug_canonical" ON "catalog_slugs" USING btree ("category") WHERE "catalog_slugs"."canonical";--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_brand_slug_canonical" ON "catalog_slugs" USING btree ("brand") WHERE "catalog_slugs"."canonical";--> statement-breakpoint
-- Freeze the legacy defaults here so future catalog edits cannot change this migration.
--> statement-breakpoint
SELECT pg_advisory_xact_lock(20261203, 1);
--> statement-breakpoint
INSERT INTO catalog_departments (code, label, "sortOrder") VALUES
  ('sports-supplements', '{"en":"Sports Supplements","ar":"المكملات الرياضية"}'::jsonb, 0),
  ('skincare', '{"en":"Skincare","ar":"العناية بالبشرة"}'::jsonb, 1),
  ('hair-care', '{"en":"Hair Care","ar":"العناية بالشعر"}'::jsonb, 2),
  ('personal-care', '{"en":"Personal Care","ar":"العناية الشخصية"}'::jsonb, 3),
  ('health-wellness', '{"en":"Health & Wellness","ar":"الصحة والعافية"}'::jsonb, 4);
--> statement-breakpoint
INSERT INTO catalog_category_definitions (code, department, label, "sortOrder", policy) VALUES
  ('protein-powders', 'sports-supplements', '{"en":"Protein Powders","ar":"مساحيق البروتين"}'::jsonb, 0, '{"facts":["protein"],"serving":true,"flavor":true,"pack":true,"wellness":false}'::jsonb),
  ('creatine', 'sports-supplements', '{"en":"Creatine","ar":"الكرياتين"}'::jsonb, 1, '{"facts":["creatine-monohydrate"],"serving":true,"flavor":true,"pack":true,"wellness":false}'::jsonb),
  ('pre-workout', 'sports-supplements', '{"en":"Pre-Workout","ar":"مكملات ما قبل التمرين"}'::jsonb, 2, '{"facts":["caffeine"],"serving":true,"flavor":true,"pack":true,"wellness":false}'::jsonb),
  ('mass-gainers', 'sports-supplements', '{"en":"Mass Gainers","ar":"مكملات زيادة الوزن"}'::jsonb, 3, '{"facts":["calories","protein"],"serving":true,"flavor":true,"pack":true,"wellness":false}'::jsonb),
  ('amino-acids', 'sports-supplements', '{"en":"Amino Acids","ar":"الأحماض الأمينية"}'::jsonb, 4, '{"facts":["bcaa"],"serving":true,"flavor":true,"pack":true,"wellness":false}'::jsonb),
  ('facial-cleansers', 'skincare', '{"en":"Facial Cleansers","ar":"غسول الوجه"}'::jsonb, 5, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('facial-moisturizers', 'skincare', '{"en":"Facial Moisturizers","ar":"مرطبات الوجه"}'::jsonb, 6, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('facial-sunscreens', 'skincare', '{"en":"Facial Sunscreens","ar":"واقيات الشمس للوجه"}'::jsonb, 7, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('face-serums', 'skincare', '{"en":"Face Serums","ar":"سيروم الوجه"}'::jsonb, 8, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('shampoo', 'hair-care', '{"en":"Shampoo","ar":"الشامبو"}'::jsonb, 9, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('conditioner', 'hair-care', '{"en":"Conditioner","ar":"البلسم"}'::jsonb, 10, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('leave-in-care', 'hair-care', '{"en":"Leave-In Care","ar":"العناية التي تُترك على الشعر"}'::jsonb, 11, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('body-cleansing', 'personal-care', '{"en":"Body Cleansing","ar":"تنظيف الجسم"}'::jsonb, 12, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('body-moisturizers', 'personal-care', '{"en":"Body Moisturizers","ar":"مرطبات الجسم"}'::jsonb, 13, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('underarm-care', 'personal-care', '{"en":"Underarm Care","ar":"العناية تحت الإبط"}'::jsonb, 14, '{"facts":[],"serving":false,"flavor":false,"pack":true,"wellness":false}'::jsonb),
  ('vitamins-multivitamins', 'health-wellness', '{"en":"Vitamins & Multivitamins","ar":"الفيتامينات والفيتامينات المتعددة"}'::jsonb, 15, '{"facts":[],"serving":true,"flavor":false,"pack":true,"wellness":true}'::jsonb),
  ('minerals', 'health-wellness', '{"en":"Minerals","ar":"المعادن"}'::jsonb, 16, '{"facts":["elemental-magnesium"],"serving":true,"flavor":false,"pack":true,"wellness":true}'::jsonb),
  ('omega-3', 'health-wellness', '{"en":"Omega-3","ar":"أوميغا ٣"}'::jsonb, 17, '{"facts":["epa","dha"],"serving":true,"flavor":false,"pack":true,"wellness":true}'::jsonb);
--> statement-breakpoint
UPDATE catalog_departments AS row SET label = COALESCE(t.payload->'label', row.label),
  intro = t.payload->'intro', image = t.payload->'image',
  "sortOrder" = COALESCE((t.payload->>'sortOrder')::integer, row."sortOrder"),
  active = COALESCE((t.payload->>'active')::boolean, row.active)
FROM catalog_taxonomy t WHERE t.key = 'department:' || row.code;
--> statement-breakpoint
UPDATE catalog_category_definitions AS row SET label = COALESCE(t.payload->'label', row.label),
  intro = t.payload->'intro', image = t.payload->'image',
  "sortOrder" = COALESCE((t.payload->>'sortOrder')::integer, row."sortOrder"),
  active = COALESCE((t.payload->>'active')::boolean, row.active)
FROM catalog_taxonomy t WHERE t.key = 'category:' || row.code;
--> statement-breakpoint
INSERT INTO catalog_category_types (category, code, label) VALUES
  ('protein-powders', 'whey-concentrate-blend', '{"en":"Whey Concentrate/Blend","ar":"واي بروتين مركز أو خليط"}'::jsonb),
  ('protein-powders', 'whey-isolate', '{"en":"Whey Isolate","ar":"واي بروتين معزول"}'::jsonb),
  ('creatine', 'creatine-monohydrate', '{"en":"Creatine Monohydrate","ar":"كرياتين مونوهيدرات"}'::jsonb),
  ('pre-workout', 'caffeinated-powder', '{"en":"Caffeinated Pre-Workout Powder","ar":"مسحوق ما قبل التمرين بالكافيين"}'::jsonb),
  ('mass-gainers', 'mass-gainer-powder', '{"en":"Mass-Gainer Powder","ar":"مسحوق زيادة الوزن"}'::jsonb),
  ('amino-acids', 'bcaa-powder', '{"en":"BCAA Powder","ar":"مسحوق BCAA"}'::jsonb),
  ('facial-cleansers', 'gentle-hydrating', '{"en":"Gentle Hydrating Cleanser","ar":"غسول لطيف مرطب"}'::jsonb),
  ('facial-cleansers', 'gentle-foaming', '{"en":"Gentle Foaming Cleanser","ar":"غسول رغوي لطيف"}'::jsonb),
  ('facial-moisturizers', 'lightweight-gel-cream', '{"en":"Lightweight Gel-Cream","ar":"جل كريم خفيف"}'::jsonb),
  ('facial-moisturizers', 'rich-face-cream', '{"en":"Rich Cream","ar":"كريم غني"}'::jsonb),
  ('facial-sunscreens', 'hydrating-sunscreen', '{"en":"Hydrating Facial Sunscreen","ar":"واقي شمس مرطب للوجه"}'::jsonb),
  ('facial-sunscreens', 'matte-sunscreen', '{"en":"Matte Facial Sunscreen","ar":"واقي شمس مطفي للوجه"}'::jsonb),
  ('face-serums', 'niacinamide', '{"en":"Niacinamide Serum","ar":"سيروم النياسيناميد"}'::jsonb),
  ('face-serums', 'vitamin-c', '{"en":"Vitamin C Serum","ar":"سيروم فيتامين سي"}'::jsonb),
  ('shampoo', 'everyday-shampoo', '{"en":"Gentle Everyday Shampoo","ar":"شامبو يومي لطيف"}'::jsonb),
  ('conditioner', 'detangling-conditioner', '{"en":"Lightweight Detangling Conditioner","ar":"بلسم خفيف لفك التشابك"}'::jsonb),
  ('leave-in-care', 'leave-in-cream', '{"en":"Moisturizing Leave-In Cream","ar":"كريم مرطب يُترك على الشعر"}'::jsonb),
  ('body-cleansing', 'body-wash', '{"en":"Gentle Daily Body Wash","ar":"غسول جسم يومي لطيف"}'::jsonb),
  ('body-cleansing', 'cleansing-bar', '{"en":"Gentle Cleansing Bar","ar":"قطعة تنظيف لطيفة"}'::jsonb),
  ('body-moisturizers', 'body-lotion', '{"en":"Lightweight Daily Body Lotion","ar":"لوشن جسم يومي خفيف"}'::jsonb),
  ('body-moisturizers', 'body-cream', '{"en":"Rich Body Cream for Dry Skin","ar":"كريم جسم غني للبشرة الجافة"}'::jsonb),
  ('underarm-care', 'deodorant', '{"en":"Odor-control Deodorant","ar":"مزيل رائحة العرق"}'::jsonb),
  ('underarm-care', 'antiperspirant', '{"en":"Sweat-control Antiperspirant","ar":"مضاد للتعرق"}'::jsonb),
  ('vitamins-multivitamins', 'multivitamin', '{"en":"General Adult Multivitamin","ar":"فيتامينات متعددة للبالغين"}'::jsonb),
  ('vitamins-multivitamins', 'vitamin-d3', '{"en":"Vitamin D3","ar":"فيتامين د٣"}'::jsonb),
  ('minerals', 'magnesium-bisglycinate', '{"en":"Magnesium Bisglycinate","ar":"مغنيسيوم بيسغليسينات"}'::jsonb),
  ('omega-3', 'fish-oil', '{"en":"Omega-3 Fish Oil","ar":"زيت سمك أوميغا ٣"}'::jsonb);
--> statement-breakpoint
INSERT INTO catalog_attribute_definitions (code, label, kind, choices, unit) VALUES
  ('skinType', '{"en":"Skin type","ar":"نوع البشرة"}'::jsonb, 'multiple', '{"normal":{"en":"Normal","ar":"عادية"},"dry":{"en":"Dry","ar":"جافة"},"oily":{"en":"Oily","ar":"دهنية"},"combination":{"en":"Combination","ar":"مختلطة"},"sensitive":{"en":"Sensitive","ar":"حساسة"}}'::jsonb, NULL),
  ('fragranceFree', '{"en":"Fragrance free","ar":"خالٍ من العطر"}'::jsonb, 'boolean', NULL, NULL),
  ('finish', '{"en":"Finish","ar":"المظهر النهائي"}'::jsonb, 'single', '{"hydrating":{"en":"Hydrating","ar":"مرطب"},"matte":{"en":"Matte","ar":"مطفي"},"lightweight":{"en":"Lightweight","ar":"خفيف"},"rich":{"en":"Rich","ar":"غني"}}'::jsonb, NULL),
  ('spf', '{"en":"SPF","ar":"عامل الحماية من الشمس"}'::jsonb, 'number', NULL, NULL),
  ('spfPlus', '{"en":"SPF plus","ar":"عامل الحماية مع علامة +"}'::jsonb, 'boolean', NULL, NULL),
  ('untinted', '{"en":"Untinted","ar":"غير ملون"}'::jsonb, 'boolean', NULL, NULL),
  ('broadSpectrum', '{"en":"Broad spectrum","ar":"واسع الطيف"}'::jsonb, 'boolean', NULL, NULL),
  ('waterResistance', '{"en":"Water resistance","ar":"مقاومة الماء"}'::jsonb, 'boolean', NULL, NULL),
  ('serumConcern', '{"en":"Concern","ar":"الاهتمام بالبشرة"}'::jsonb, 'multiple', '{"shine":{"en":"Visible shine","ar":"لمعان البشرة"},"dullness":{"en":"Dullness","ar":"بهتان البشرة"},"uneven-tone":{"en":"Uneven-looking tone","ar":"مظهر لون غير موحد"}}'::jsonb, NULL),
  ('concentration', '{"en":"Label concentration","ar":"التركيز حسب الملصق"}'::jsonb, 'number', NULL, '%'),
  ('hairConcern', '{"en":"Hair concern","ar":"احتياجات الشعر"}'::jsonb, 'multiple', '{"dryness":{"en":"Dryness","ar":"الجفاف"},"tangles":{"en":"Tangles","ar":"التشابك"},"frizz":{"en":"Frizz","ar":"الهيشان"}}'::jsonb, NULL),
  ('hairType', '{"en":"Hair type","ar":"نوع الشعر"}'::jsonb, 'multiple', '{"straight":{"en":"Straight","ar":"مفرود"},"wavy":{"en":"Wavy","ar":"مموج"},"curly":{"en":"Curly","ar":"مجعد"},"coily":{"en":"Coily","ar":"شديد التجعد"}}'::jsonb, NULL),
  ('useMode', '{"en":"Use mode","ar":"طريقة الاستخدام"}'::jsonb, 'single', '{"rinse-out":{"en":"Rinse-out","ar":"يُشطف"},"leave-in":{"en":"Leave-in","ar":"يُترك على الشعر"}}'::jsonb, NULL),
  ('underarmFunction', '{"en":"Function","ar":"الوظيفة"}'::jsonb, 'single', '{"odor":{"en":"Odor control","ar":"التحكم في الرائحة"},"sweat":{"en":"Sweat control","ar":"التحكم في التعرق"}}'::jsonb, NULL),
  ('flavor', '{"en":"Flavor","ar":"النكهة"}'::jsonb, 'single', '{"chocolate":{"en":"Chocolate","ar":"شوكولاتة"},"strawberry":{"en":"Strawberry","ar":"فراولة"},"fruit-punch":{"en":"Fruit Punch","ar":"كوكتيل فواكه"},"unflavored":{"en":"Unflavored","ar":"بدون نكهة"}}'::jsonb, NULL);
--> statement-breakpoint
INSERT INTO catalog_category_attributes (category, attribute, scope, required, "sortOrder") VALUES
  ('facial-cleansers', 'skinType', 'product', false, 0),
  ('facial-cleansers', 'fragranceFree', 'product', false, 1),
  ('facial-moisturizers', 'skinType', 'product', false, 0),
  ('facial-moisturizers', 'finish', 'product', false, 1),
  ('facial-sunscreens', 'finish', 'product', true, 0),
  ('facial-sunscreens', 'spf', 'product', true, 1),
  ('facial-sunscreens', 'spfPlus', 'product', true, 2),
  ('facial-sunscreens', 'untinted', 'product', true, 3),
  ('facial-sunscreens', 'skinType', 'product', false, 4),
  ('facial-sunscreens', 'broadSpectrum', 'product', false, 5),
  ('facial-sunscreens', 'waterResistance', 'product', false, 6),
  ('face-serums', 'skinType', 'product', false, 0),
  ('face-serums', 'serumConcern', 'product', false, 1),
  ('face-serums', 'concentration', 'product', false, 2),
  ('shampoo', 'hairConcern', 'product', false, 0),
  ('shampoo', 'hairType', 'product', false, 1),
  ('conditioner', 'useMode', 'product', true, 0),
  ('conditioner', 'hairConcern', 'product', false, 1),
  ('conditioner', 'hairType', 'product', false, 2),
  ('leave-in-care', 'useMode', 'product', true, 0),
  ('leave-in-care', 'hairConcern', 'product', false, 1),
  ('leave-in-care', 'hairType', 'product', false, 2),
  ('body-cleansing', 'fragranceFree', 'product', false, 0),
  ('body-moisturizers', 'fragranceFree', 'product', false, 0),
  ('body-moisturizers', 'finish', 'product', false, 1),
  ('underarm-care', 'underarmFunction', 'product', true, 0),
  ('underarm-care', 'fragranceFree', 'product', false, 1);
--> statement-breakpoint
DELETE FROM catalog_category_attributes a USING catalog_categories old WHERE old.code = a.category AND NOT a.required;
--> statement-breakpoint
INSERT INTO catalog_category_attributes (category, attribute, scope, required, "sortOrder")
SELECT old.code, assignment.code, 'product', false, 100 + assignment.position
FROM catalog_categories old
CROSS JOIN LATERAL jsonb_array_elements_text(old."optionalAttributes") WITH ORDINALITY AS assignment(code, position);
--> statement-breakpoint
INSERT INTO catalog_slugs (kind, slug, department) SELECT 'department', code, code FROM catalog_departments;
INSERT INTO catalog_slugs (kind, slug, category) SELECT 'category', code, code FROM catalog_category_definitions;
INSERT INTO catalog_slugs (kind, slug, brand) SELECT 'brand', slug, slug FROM catalog_brands;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM catalog_products p LEFT JOIN catalog_category_types t
      ON t.category = p.category AND t.code = p.payload->>'type' WHERE t.code IS NULL
  ) THEN
    RAISE EXCEPTION 'Catalog backfill found an unmapped product type';
  END IF;
  IF EXISTS (
    SELECT 1 FROM catalog_taxonomy t
    WHERE NOT EXISTS (SELECT 1 FROM catalog_departments d WHERE t.key = 'department:' || d.code)
      AND NOT EXISTS (SELECT 1 FROM catalog_category_definitions c WHERE t.key = 'category:' || c.code)
  ) THEN
    RAISE EXCEPTION 'Catalog backfill found an unmapped legacy taxonomy override';
  END IF;
  IF EXISTS (
    SELECT 1 FROM catalog_products p
    CROSS JOIN LATERAL jsonb_each(COALESCE(p.payload->'attributes', '{}'::jsonb)) AS field(code, value)
    LEFT JOIN catalog_category_attributes a ON a.category = p.category AND a.attribute = field.code
    LEFT JOIN catalog_attribute_definitions d ON d.code = a.attribute
    WHERE (CASE d.kind
      WHEN 'boolean' THEN jsonb_typeof(field.value) = 'boolean'
      WHEN 'text' THEN jsonb_typeof(field.value) = 'string' AND btrim(field.value #>> '{}') <> ''
      WHEN 'number' THEN jsonb_typeof(field.value) = 'number' AND CASE
        WHEN d.code = 'spf' THEN (field.value #>> '{}')::numeric > 0 AND mod((field.value #>> '{}')::numeric, 1) = 0
        WHEN d.unit = '%' THEN (field.value #>> '{}')::numeric BETWEEN 0 AND 100
        ELSE true
      END
      WHEN 'single' THEN jsonb_typeof(field.value) = 'string' AND d.choices ? (field.value #>> '{}')
      WHEN 'multiple' THEN CASE WHEN jsonb_typeof(field.value) = 'array' THEN
        jsonb_array_length(field.value) > 0 AND NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(field.value) choice
          WHERE jsonb_typeof(choice) <> 'string' OR NOT (d.choices ? (choice #>> '{}'))
        ) AND jsonb_array_length(field.value) = (SELECT count(DISTINCT choice) FROM jsonb_array_elements(field.value) choice)
        ELSE false END
      ELSE false END) IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'Catalog backfill found an invalid product attribute; inspect assignments and values before migrating';
  END IF;
  IF EXISTS (
    SELECT 1 FROM catalog_variants v
    JOIN catalog_attribute_definitions d ON d.code = 'flavor'
    WHERE v.payload->>'flavor' IS NOT NULL AND NOT (d.choices ? (v.payload->>'flavor'))
  ) THEN
    RAISE EXCEPTION 'Catalog backfill found an unmapped legacy flavor';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "catalog_products" ADD CONSTRAINT "catalog_products_category_catalog_category_definitions_code_fk" FOREIGN KEY ("category") REFERENCES "public"."catalog_category_definitions"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_products_category_idx" ON "catalog_products" USING btree ("category");
