from collections.abc import Iterator
from importlib import import_module

from alembic.config import Config
from alembic.runtime.environment import EnvironmentContext
from alembic.script import Script, ScriptDirectory
from alembic.script.revision import RevisionMap
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import NullPool

from core.version import BUSINESS_VERSION
from database.config import ensure_database_exists, settings

MIGRATION_MODULES = (
    "database.alembic.versions.0001_initial_schema",
    "database.alembic.versions.0002_seed_data",
    "database.alembic.versions.0003_add_voice_consultation_tables",
    "database.alembic.versions.0004_seed_voice_consultation_menu",
    "database.alembic.versions.0005_add_greeting_mode_to_robot_voice_config",
    "database.alembic.versions.0006_seed_robot_slot_restart_button",
    "database.alembic.versions.0007_add_wake_reply_to_robot_voice_config",
    "database.alembic.versions.0008_add_broadcast_steps_to_task",
    "database.alembic.versions.0009_migrate_broadcast_text_to_steps",
    "database.alembic.versions.0010_widen_wake_reply_text",
    "database.alembic.versions.0011_fix_execution_record_broadcast_steps_format",
    "database.alembic.versions.0012_fix_broadcast_steps_null_interval",
    "database.alembic.versions.0013_fix_legacy_broadcast_steps_keys",
    "database.alembic.versions.0014_add_performance_steps_and_meeting_mode",
    "database.alembic.versions.0015_update_task_type_comment",
    "database.alembic.versions.0016_robot_meeting_mode_drop_voice_config_enabled",
    "database.alembic.versions.0017_drop_meeting_commands_from_voice_config",
    "database.alembic.versions.0018_update_performance_steps_comment",
    "database.alembic.versions.0019_seed_performance_preset_music",
    "database.alembic.versions.0020_seed_builtin_baduanjin_task",
    "database.alembic.versions.0021_add_meeting_minute_tables",
    "database.alembic.versions.0022_seed_meeting_minutes_menu",
    "database.alembic.versions.0023_remove_meeting_voiceprint_bluetooth_menu",
    "database.alembic.versions.0024_add_volume_control_to_robot_voice_config",
)


def _iter_scripts() -> Iterator[Script]:
    for module_name in MIGRATION_MODULES:
        module = import_module(module_name)
        yield Script(module, module.revision, "")


def _script_directory() -> ScriptDirectory:
    script = ScriptDirectory(".")
    script.revision_map = RevisionMap(_iter_scripts)
    return script


def _database_label() -> str:
    return (
        f"{settings.database.host}:{settings.database.port}/{settings.database.database}"
        f"（业务版本 {BUSINESS_VERSION}）"
    )


def _create_engine() -> Engine:
    return create_engine(
        settings.database.build_url(async_mode=False),
        poolclass=NullPool,
    )


def show_heads() -> None:
    heads = _script_directory().get_heads()
    print(f"可用迁移版本: {', '.join(heads)}")


def show_current() -> None:
    print(f"目标数据库: {_database_label()}")
    engine = _create_engine()
    try:
        with engine.connect() as connection:
            if not inspect(connection).has_table("alembic_version"):
                print("当前迁移版本: 空")
                return
            versions = connection.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalars().all()
            print(f"当前迁移版本: {', '.join(versions) if versions else '空'}")
    finally:
        engine.dispose()


def upgrade() -> None:
    print(f"目标数据库: {_database_label()}")
    ensure_database_exists(settings.database)
    script = _script_directory()
    heads = script.get_heads()
    engine = _create_engine()

    def do_upgrade(revision, context):
        return script._upgrade_revs(heads, revision)

    try:
        with engine.connect() as connection:
            environment = EnvironmentContext(Config(), script)
            environment.configure(connection=connection, fn=do_upgrade)
            with environment.begin_transaction():
                environment.run_migrations()
        print(f"数据库迁移完成: {', '.join(heads)}")
    finally:
        engine.dispose()
