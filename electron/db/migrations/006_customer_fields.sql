-- Phase 8: Darzee's customer form fields, and a photo of the paper measurement slip.
-- `address` stays as the house number / landmark line.
ALTER TABLE customers ADD COLUMN dob INTEGER;
ALTER TABLE customers ADD COLUMN gender TEXT CHECK (gender IS NULL OR gender IN ('male', 'female', 'other'));
ALTER TABLE customers ADD COLUMN city TEXT;
ALTER TABLE customers ADD COLUMN state TEXT;
ALTER TABLE customers ADD COLUMN postal_code TEXT;

-- JPEG data URL, resized in the app before saving (kept out of list queries).
ALTER TABLE measurements ADD COLUMN photo TEXT;
