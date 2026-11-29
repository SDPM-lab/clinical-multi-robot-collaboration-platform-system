#!/usr/bin/env python3
"""Generate docs/database-er.md (a Mermaid ER diagram) from the live PostgreSQL schema.

Reads tables, columns, primary keys, unique keys and foreign keys from the
database, so the diagram always matches what the migrations created.

Usage: python3 scripts/generate-er-diagram.py [--database medisync]
"""
import argparse
import subprocess
from collections import defaultdict
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "database-er.md"

# Relationship labels (child table, foreign key column) -> label.
LABELS = {
    ("tasks", "source_place_id"): "source",
    ("tasks", "destination_place_id"): "destination",
    ("tasks", "requested_robot_id"): "requested robot",
    ("tasks", "assigned_robot_id"): "assigned robot",
    ("task_capabilities", "task_id"): "requires",
    ("task_events", "task_id"): "status history",
    ("task_events", "robot_id"): "robot at the time",
}

# Mermaid attribute types must be single words.
TYPES = {"int4": "int", "int8": "bigint", "float8": "double", "bool": "boolean", "_text": "text_array"}


def query(database, sql):
    result = subprocess.run(["psql", "-d", database, "-At", "-F", "\t", "-c", sql],
                            check=True, capture_output=True, text=True)
    return [line.split("\t") for line in result.stdout.splitlines() if line]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--database", default="medisync")
    database = parser.parse_args().database

    columns = query(database, r"""
        select table_name, column_name, udt_name, is_nullable from information_schema.columns
        where table_schema = 'public' and table_name not like '\_\_%'
        order by table_name, ordinal_position""")
    keys = query(database, """
        select tc.table_name, kcu.column_name, tc.constraint_type
        from information_schema.table_constraints tc
        join information_schema.key_column_usage kcu
          on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
        where tc.table_schema = 'public' and tc.constraint_type in ('PRIMARY KEY', 'FOREIGN KEY')""")
    unique = query(database, """
        select t.relname, a.attname from pg_index i
        join pg_class t on t.oid = i.indrelid
        join pg_namespace n on n.oid = t.relnamespace
        join pg_attribute a on a.attrelid = t.oid and a.attnum = i.indkey[0]
        where n.nspname = 'public' and i.indisunique and not i.indisprimary and i.indnatts = 1""")
    foreign = query(database, """
        select tc.table_name, kcu.column_name, ccu.table_name
        from information_schema.table_constraints tc
        join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name
        join information_schema.constraint_column_usage ccu on tc.constraint_name = ccu.constraint_name
        where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
        order by ccu.table_name, tc.table_name, kcu.column_name""")

    marks = defaultdict(list)
    for table, column, kind in keys:
        marks[(table, column)].append("PK" if kind == "PRIMARY KEY" else "FK")
    for table, column in unique:
        marks[(table, column)].append("UK")
    nullable = {(table, column) for table, column, _, null in columns if null == "YES"}

    lines = ["erDiagram"]
    for parent, child, column in ((p, c, col) for c, col, p in foreign):
        relation = "|o--o{" if (child, column) in nullable else "||--o{"
        lines.append(f'    {parent} {relation} {child} : "{LABELS.get((child, column), column)}"')
    tables = defaultdict(list)
    for table, column, udt, _ in columns:
        tables[table].append((column, TYPES.get(udt, udt)))
    for table, fields in tables.items():
        lines.append(f"    {table} {{")
        for column, kind in fields:
            key = ",".join(marks.get((table, column), []))
            comment = ' "nullable"' if (table, column) in nullable else ""
            lines.append(f"        {kind} {column}{' ' + key if key else ''}{comment}")
        lines.append("    }")

    OUTPUT.write_text(
        "# 資料庫 ER 圖\n\n"
        "由 `scripts/generate-er-diagram.py` 從實際資料庫產生，請勿手動修改；資料表變更後重新執行。"
        "設計說明見 `database-plan.md`。\n\n"
        "- `PK` 主鍵、`FK` 外鍵、`UK` 唯一；`nullable` 表示可以沒有值。\n"
        "- `||--o{` 一對多（必填）；`|o--o{` 一對多（可空，例如任務尚未指派機器人）。\n"
        "- `users`、`system_state` 與其他表沒有外鍵關聯。\n\n"
        "```mermaid\n" + "\n".join(lines) + "\n```\n",
        encoding="utf-8")
    print(f"Wrote {OUTPUT} ({len(tables)} tables, {len(foreign)} relationships)")


if __name__ == "__main__":
    main()
