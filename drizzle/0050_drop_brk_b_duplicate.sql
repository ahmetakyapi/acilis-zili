-- Aynı hissenin yinelenen satırı (sahibinin onayıyla, 25 Aralık 2026).
-- Yalnız kanonik BRK.B satırı varken silinir; üye tablolarına dokunulmaz.
DELETE FROM "symbols" WHERE "symbol" = 'BRK-B' AND EXISTS (SELECT 1 FROM "symbols" WHERE "symbol" = 'BRK.B');
