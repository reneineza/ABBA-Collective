-- Corrects the "made in" wording in products and journal articles already saved in the
-- database (schema.sql only fills in starter content that is missing, so it can't do this).
-- Run once in the Supabase SQL editor. Safe to run again: text already corrected is left alone.
BEGIN;

UPDATE public.products
SET details = replace(replace(details,
      'Custom milled in Portugal.', 'Made in Rwanda.'),
      'Tailored fit in Italy.', 'Tailored fit. Made in Rwanda.')
WHERE details LIKE '%Custom milled in Portugal.%' OR details LIKE '%Tailored fit in Italy.%';

UPDATE public.journal_posts
SET excerpt = replace(excerpt,
      'Behind the scenes of our 480 GSM custom milling process in Portugal.',
      'Why we care how every ABBA garment is made in Rwanda.'),
    content = ARRAY(
      SELECT replace(p.paragraph, 'is milled custom in Portugal using', 'is made in Rwanda using')
      FROM unnest(content) WITH ORDINALITY AS p(paragraph, n) ORDER BY p.n)
WHERE slug = 'architecture-of-grace-craftsmanship-matters';

COMMIT;

-- Should return no rows. Any row listed still mentions Portugal or Italy and needs a manual edit.
SELECT 'product' AS kind, name FROM public.products
WHERE concat_ws(' ', description, story, details) ~* 'portugal|italy'
UNION ALL
SELECT 'article', title FROM public.journal_posts
WHERE concat_ws(' ', title, excerpt, array_to_string(content, ' ')) ~* 'portugal|italy';
