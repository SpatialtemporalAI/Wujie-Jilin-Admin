import os
import sys

os.environ.setdefault("ENVIR", "prod")

import uvicorn


def run() -> None:
    if "--migrate" in sys.argv:
        from migration_runner import upgrade

        upgrade()
        return
    if "--migrate-current" in sys.argv:
        from migration_runner import show_current

        show_current()
        return
    if "--migrate-heads" in sys.argv:
        from migration_runner import show_heads

        show_heads()
        return

    from main import app

    if "--check" in sys.argv:
        print(f"应用加载成功，已注册 {len(app.routes)} 条路由")
        return

    uvicorn.run(
        app,
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", "8000")),
        log_level=os.getenv("LOG_LEVEL", "info"),
    )


if __name__ == "__main__":
    run()
