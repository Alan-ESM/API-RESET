from __future__ import annotations

import asyncio
from datetime import datetime
import logging
from pathlib import Path

from sqlalchemy import MetaData, Table, create_engine

from config import settings

logger = logging.getLogger(__name__)


class BackupService:
    def __init__(self) -> None:
        self.backup_dir = Path(settings.backup_dir)
        self.backup_dir.mkdir(parents=True, exist_ok=True)

    async def schedule(self) -> None:
        while True:
            try:
                backup_path = await asyncio.to_thread(self.create_sql_backup)
                logger.info("Backup SQL cree: %s", backup_path)
            except Exception:
                logger.exception("Echec pendant la generation du backup SQL.")
            await asyncio.sleep(settings.backup_interval_hours * 3600)

    def create_sql_backup(self) -> Path:
        engine = create_engine(settings.sync_database_url, echo=False)
        metadata = MetaData()
        metadata.reflect(bind=engine)
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        backup_path = self.backup_dir / f"studentcorex_backup_{timestamp}.sql"

        lines: list[str] = [
            "-- StudentCoreX SQL backup",
            f"-- Generated at {datetime.utcnow().isoformat()}Z",
            "",
        ]
        with engine.begin() as connection:
            for table in metadata.sorted_tables:
                lines.extend(self._dump_table_schema(connection, table))
                lines.extend(self._dump_table_rows(connection, table))
                lines.append("")

        backup_path.write_text("\n".join(lines), encoding="utf-8")
        return backup_path

    def _dump_table_schema(self, connection, table: Table) -> list[str]:
        if settings.is_sqlite:
            row = connection.exec_driver_sql(
                "SELECT sql FROM sqlite_master WHERE type='table' AND name = ?",
                (table.name,),
            ).fetchone()
            create_sql = row[0] if row else ""
        else:
            row = connection.exec_driver_sql(f"SHOW CREATE TABLE `{table.name}`").fetchone()
            create_sql = row[1] if row else ""

        lines = [f"-- Schema for {table.name}"]
        if create_sql:
            lines.append(create_sql if create_sql.endswith(";") else f"{create_sql};")
        return lines

    def _dump_table_rows(self, connection, table: Table) -> list[str]:
        rows = connection.execute(table.select()).mappings().all()
        if not rows:
            return [f"-- No data for {table.name}"]

        statements = [f"-- Data for {table.name}"]
        for row in rows:
            columns = ", ".join(f"`{column}`" for column in row.keys())
            values = ", ".join(self._sql_literal(value) for value in row.values())
            statements.append(f"INSERT INTO `{table.name}` ({columns}) VALUES ({values});")
        return statements

    def _sql_literal(self, value) -> str:
        if value is None:
            return "NULL"
        if isinstance(value, bool):
            return "1" if value else "0"
        if isinstance(value, (int, float)):
            return str(value)
        escaped = str(value).replace("'", "''")
        return f"'{escaped}'"
