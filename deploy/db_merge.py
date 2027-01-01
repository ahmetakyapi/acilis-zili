#!/usr/bin/env python3
"""Neon'daki geçmiş veriyi yerel veritabanına birleştiren SQL'in üreticisi (4 Aralık 2026).

Saf: girdi veritabanı kataloğu (JSON), çıktı SQL metni. Veritabanına kendisi
bağlanmaz; deploy/db-merge-from-neon.sh kataloğu `CATALOG_SQL` ile okur,
SQL'i psql'e verir. Testler: tests/deploy/test_db_merge.py.

BAĞLAM. 4 Aralık'ta Neon'un aylık ağ aktarımı kotası doldu; site boş bir
yerel Postgres'e geçti (docs/deploy-vps.md → "Veritabanı: VPS Postgres +
Neon Yedek"). 1 Ocak 2027'de Neon yeniden okunabilir olunca dört aylık
geçmiş, o arada yerelde birikmiş yeni verinin ÜSTÜNE değil YANINA gelir.
Neon dökümü geçici `neon_import` şemasına yüklenir; bu modülün SQL'i oradan
`public`e aktarır.

KURALLAR
  - YEREL KAZANIR. Neon satırının yerelde herhangi bir benzersiz anahtarı
    (birincil anahtar ya da ifadesiz, koşulsuz benzersiz indeks: slug+dil,
    tarih, kullanıcı adı, e-posta…) tutan bir eşi varsa satır aktarılmaz;
    kalanlar `ON CONFLICT DO NOTHING` ile eklenir.
  - KİMLİK EŞLEME. Başka tabloların yabancı anahtarla gösterdiği her sütun
    için (ör. users.id, watchlists.id, investor_filings.id) bir eşleme
    tablosu kurulur: Neon değeri → yerel değer. Eşi olan satır yerel eşinin
    değerine, olmayan kendi değerine eşlenir. Böylece yerelde yeniden
    açılmış aynı kullanıcının (kullanıcı adı ya da e-posta aynı) portföyü,
    listeleri, alarmları, bildirimleri… YEREL kimliğe bağlanarak gelir;
    aynı adlı takip listesi de yerelinkine katılır. Tablo listesi ve
    yabancı anahtarlar ŞEMADAN (katalogdan) gelir: yeni tablo eklenince
    betiğe dokunmak gerekmez.
  - SIRA. Ebeveyn tablolar önce (yabancı anahtar grafiğinin topolojik
    sırası). Yabancı anahtarı yerelde karşılıksız kalan satır atlanır
    (işlemi düşürmesin) ve "atlanan" sayısına girer.
  - ŞEMA FARKI. Yalnız iki tarafta da olan sütunlar taşınır; yerelde
    NOT NULL ve varsayılansız olup Neon'da bulunmayan sütun varsa tablo
    atlanır (not düşülür). Hesaplanan (generated) sütunlar yazılmaz.
  - Yerelde bilerek silinen satırlar (`SKIP_ROWS`) geri gelmez.
  - Diziler (sequence) en büyük değere çekilir.
  - Her şey TEK İŞLEMDE; `apply=False` sonunda ROLLBACK (kuru koşu gerçek
    sayıları verir ama yazmaz).
"""

from __future__ import annotations

import json
import sys

SOURCE_SCHEMA = "neon_import"

# DOĞAL ANAHTARLAR — veritabanında benzersiz kısıtı OLMAYAN ama birleştirmede
# "aynı satır" sayılması gereken sütunlar (yalnız eşleme için; kısıt değil).
# Takip listesinin adı kullanıcı başına benzersiz değil, ama yerelde yeniden
# açılmış hesabın varsayılan "Takip listem"i ile Neon'daki aynı adlı liste
# tek liste olmalı: Neon listesinin hisseleri yerelinkine katılır, iki
# "Takip listem" oluşmaz (4 Aralık 2026, yerel denemede görüldü).
NATURAL_KEYS: dict[str, list[list[str]]] = {
    "watchlists": [["user_id", "name"]],
}

# YERELDE BİLEREK SİLİNEN SATIRLAR — birleştirme geri getirmesin. Koşul sahne
# sorgusunda `s` takma adıyla Neon satırını süzer. BRK-B: 0050 migration'ı
# (25 Aralık 2026) yinelenen satırı sildi; Neon 4 Aralık hâlinde duruyor ve
# satır yerelde eşsiz göründüğü için geri eklenirdi. Koşul 0050 ile aynı:
# yalnız kanonik BRK.B yerelde varken atlanır.
SKIP_ROWS: dict[str, str] = {
    "symbols": """s."symbol" = 'BRK-B' and exists (select 1 from public."symbols" k where k."symbol" = 'BRK.B')""",
}

CATALOG_SQL = r"""
with rels as (
  select c.oid, c.relname, n.nspname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and n.nspname in ('public', 'neon_import')
)
select json_build_object(
  'tables', coalesce((select json_object_agg(r.relname, json_build_object(
      'columns', (select json_agg(json_build_object(
          'name', a.attname,
          'type', format_type(a.atttypid, a.atttypmod),
          'notnull', a.attnotnull,
          'hasdefault', a.atthasdef,
          'default', pg_get_expr(d.adbin, d.adrelid),
          'generated', a.attgenerated <> '',
          'identity', a.attidentity::text
        ) order by a.attnum)
        from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped),
      'uniques', coalesce((select json_agg(u.cols order by u.primary_first, u.iname) from (
          select i.indexrelid::regclass::text as iname, (not i.indisprimary) as primary_first,
                 (select json_agg(a.attname order by k.ord)
                  from unnest(i.indkey::int2[]) with ordinality k(attnum, ord)
                  join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum) as cols
          from pg_index i
          where i.indrelid = r.oid and i.indisunique and i.indpred is null and i.indexprs is null
        ) u), '[]'::json)
    )) from rels r where r.nspname = 'public'), '{}'::json),
  'source', coalesce((select json_object_agg(r.relname, (select json_agg(a.attname order by a.attnum)
      from pg_attribute a where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped))
    from rels r where r.nspname = 'neon_import'), '{}'::json),
  'fks', coalesce((select json_agg(json_build_object(
      'table', cl.relname, 'column', a.attname, 'ref_table', rc.relname, 'ref_column', ra.attname
    ) order by cl.relname, a.attname)
    from pg_constraint co
    join pg_class cl on cl.oid = co.conrelid
    join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
    join pg_class rc on rc.oid = co.confrelid
    join pg_attribute a on a.attrelid = co.conrelid and a.attnum = co.conkey[1]
    join pg_attribute ra on ra.attrelid = co.confrelid and ra.attnum = co.confkey[1]
    where co.contype = 'f' and array_length(co.conkey, 1) = 1), '[]'::json)
)
"""


def ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def literal(text: str) -> str:
    return "'" + text.replace("'", "''") + "'"


def topo_order(tables: dict, fks: list) -> list[str]:
    """Ebeveynler önce; aynı seviyede ada göre. Döngü (öz-başvuru dışında) hata."""
    parents = {name: set() for name in tables}
    for fk in fks:
        if fk["table"] in parents and fk["ref_table"] in parents and fk["ref_table"] != fk["table"]:
            parents[fk["table"]].add(fk["ref_table"])
    order, done = [], set()
    while len(order) < len(tables):
        ready = sorted(name for name in tables if name not in done and parents[name] <= done)
        if not ready:
            raise ValueError("yabancı anahtar döngüsü: " + ", ".join(sorted(set(tables) - done)))
        for name in ready:
            order.append(name)
            done.add(name)
    return order


def map_name(table: str, column: str) -> str:
    return ident(f"map__{table}__{column}")


def stage_name(table: str) -> str:
    return ident(f"stage__{table}")


def merge_sql(catalog: dict, apply: bool = False) -> str:
    tables: dict = catalog["tables"]
    source: dict = catalog.get("source") or {}
    fks: list = catalog.get("fks") or []
    referenced = {(fk["ref_table"], fk["ref_column"]) for fk in fks if fk["ref_table"] != fk["table"]}
    fks_of: dict[str, list] = {}
    for fk in fks:
        fks_of.setdefault(fk["table"], []).append(fk)

    out = [
        "\\set ON_ERROR_STOP on",
        "begin;",
        "set local statement_timeout = 0;",
        "create temp table merge_report (ord int, tbl text, local_before bigint, neon_rows bigint,"
        " matched bigint default 0, inserted bigint default 0, note text) on commit drop;",
    ]
    mapped_ready: set[tuple[str, str]] = set()
    for ord_, table in enumerate(topo_order(tables, fks)):
        q = ident(table)
        if table not in source:
            out.append(f"insert into merge_report values ({ord_}, {literal(table)}, (select count(*) from public.{q}), 0, 0, 0, 'Neon''da yok');")
            continue
        src_cols = set(source[table])
        columns = [c for c in tables[table]["columns"] if not c["generated"]]
        cols = [c for c in columns if c["name"] in src_cols]
        required = [c["name"] for c in columns if c["notnull"] and not c["hasdefault"] and c["name"] not in src_cols]
        if required:
            note = "atlandı: yerelde zorunlu sütun Neon'da yok (" + ", ".join(required) + ")"
            out.append(f"insert into merge_report values ({ord_}, {literal(table)}, (select count(*) from public.{q}), (select count(*) from {SOURCE_SCHEMA}.{q}), 0, 0, {literal(note)});")
            continue

        # 1. Sahne: Neon satırları, yabancı anahtarları yerel kimliklere eşlenmiş.
        selects, joins = [], []
        table_fks = {fk["column"]: fk for fk in fks_of.get(table, [])}
        for index, col in enumerate(cols):
            name = col["name"]
            fk = table_fks.get(name)
            if fk and (fk["ref_table"], fk["ref_column"]) in mapped_ready:
                alias = f"m{index}"
                joins.append(f"left join pg_temp.{map_name(fk['ref_table'], fk['ref_column'])} {alias} on {alias}.old_id = s.{ident(name)}")
                selects.append(f"coalesce({alias}.new_id, s.{ident(name)}) as {ident(name)}")
            else:
                selects.append(f"s.{ident(name)}")
        skip = f" where not ({SKIP_ROWS[table]})" if table in SKIP_ROWS else ""
        out.append(f"create temp table {stage_name(table)} on commit drop as select {', '.join(selects)} from {SOURCE_SCHEMA}.{q} s {' '.join(joins)}{skip};".replace("  ", " "))

        # 2. Yerel eş: herhangi bir benzersiz anahtar tutuyor mu (yalnız sahnede olan sütunlarla).
        keys = [*tables[table].get("uniques", []), *NATURAL_KEYS.get(table, [])]
        known = {c["name"] for c in columns}
        uniques = [u for u in keys if u and all(c in src_cols and c in known for c in u)]
        match_terms = []
        for u in uniques:
            cond = " and ".join(f"l.{ident(c)} = st.{ident(c)}" for c in u)
            match_terms.append(f"exists (select 1 from public.{q} l where {cond})")
        matched = " or ".join(match_terms) if match_terms else "false"

        # 3. Eşleme tabloları (bu tabloyu gösteren her yabancı anahtar sütunu için).
        for ref_table, ref_column in sorted(referenced):
            if ref_table != table or ref_column not in src_cols:
                continue
            coalesce_parts, map_joins = [], []
            for k, u in enumerate(uniques):
                alias = f"l{k}"
                cond = " and ".join(f"{alias}.{ident(c)} = st.{ident(c)}" for c in u)
                map_joins.append(f"left join public.{q} {alias} on {cond}")
                coalesce_parts.append(f"{alias}.{ident(ref_column)}")
            coalesce_parts.append(f"st.{ident(ref_column)}")
            mt = map_name(table, ref_column)
            out.append(
                f"create temp table {mt} on commit drop as select distinct on (st.{ident(ref_column)}) st.{ident(ref_column)} as old_id,"
                f" coalesce({', '.join(coalesce_parts)}) as new_id from {stage_name(table)} st {' '.join(map_joins)}"
                f" where st.{ident(ref_column)} is not null order by st.{ident(ref_column)};"
            )
            out.append(f"create index on {mt} (old_id);")
            mapped_ready.add((table, ref_column))

        # 4. Rapor (önce) + ekleme: eşi olmayan ve ebeveyni yerelde bulunan satırlar.
        fk_conds = []
        for col in cols:
            fk = table_fks.get(col["name"])
            if not fk or fk["ref_table"] == table:
                continue
            fk_conds.append(
                f"(st.{ident(col['name'])} is null or exists (select 1 from public.{ident(fk['ref_table'])} p where p.{ident(fk['ref_column'])} = st.{ident(col['name'])}))"
            )
        where = " and ".join([f"not ({matched})", *fk_conds])
        out.append(
            f"insert into merge_report (ord, tbl, local_before, neon_rows, matched) select {ord_}, {literal(table)},"
            f" (select count(*) from public.{q}), (select count(*) from {stage_name(table)}),"
            f" (select count(*) from {stage_name(table)} st where {matched});"
        )
        overriding = " overriding system value" if any(c["identity"] == "a" for c in cols) else ""
        col_list = ", ".join(ident(c["name"]) for c in cols)
        st_list = ", ".join(f"st.{ident(c['name'])}" for c in cols)
        out.append(
            f"with ins as (insert into public.{q} ({col_list}){overriding} select {st_list} from {stage_name(table)} st"
            f" where {where} on conflict do nothing returning 1)"
            f" update merge_report set inserted = (select count(*) from ins) where tbl = {literal(table)};"
        )

    # 5. Diziler.
    for table in sorted(tables):
        for col in tables[table]["columns"]:
            if col["identity"] in ("a", "d") or "nextval(" in (col.get("default") or ""):
                out.append(
                    f"select setval(pg_get_serial_sequence({literal('public.' + ident(table))}, {literal(col['name'])}),"
                    f" greatest((select max({ident(col['name'])}) from public.{ident(table)}), 1));"
                )

    out.append(
        "select tbl as tablo, local_before as yerel_once, neon_rows as neon, matched as eslesen, inserted as eklenen,"
        " greatest(neon_rows - matched - inserted, 0) as atlanan, coalesce(note, '') as not_"
        " from merge_report where neon_rows > 0 or note is not null order by ord;"
    )
    out.append(
        "select sum(neon_rows) as neon_toplam, sum(matched) as eslesen, sum(inserted) as eklenen,"
        " sum(greatest(neon_rows - matched - inserted, 0)) as atlanan from merge_report;"
    )
    out.append("commit;" if apply else "rollback;")
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> int:
    if len(argv) >= 2 and argv[1] == "catalog-sql":
        sys.stdout.write(CATALOG_SQL)
        return 0
    if len(argv) >= 2 and argv[1] in ("dry-run", "apply"):
        catalog = json.load(sys.stdin)
        sys.stdout.write(merge_sql(catalog, apply=argv[1] == "apply"))
        return 0
    sys.stderr.write("kullanım: db_merge.py catalog-sql | dry-run | apply  (katalog JSON stdin'den)\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
