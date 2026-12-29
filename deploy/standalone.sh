#!/usr/bin/env bash
# Wujie-Jilin-Admin standalone 后端部署脚本
# 用法: ./standalone.sh <command> [options]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

APP_NAME="${APP_NAME:-wujie-cloud-standalone}"
APP_USER="${APP_USER:-wujie}"
APP_GROUP="${APP_GROUP:-wujie}"
PROJECT_DIR="${PROJECT_DIR:-/opt/wujie-cloud}"
BACKEND_DIR="${BACKEND_DIR:-${PROJECT_DIR}/backend}"
STANDALONE_DIR="${STANDALONE_DIR:-${BACKEND_DIR}/standalone}"
PREVIOUS_DIR="${PREVIOUS_DIR:-${BACKEND_DIR}/standalone.previous}"
ENV_FILE="${ENV_FILE:-${BACKEND_DIR}/.env.prod}"
LOG_DIR="${LOG_DIR:-/var/log/wujie_cloud}"
BACKEND_HOST="${BACKEND_HOST:-127.0.0.1}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
LOG_LEVEL="${LOG_LEVEL:-info}"
SERVICE_FILE="/etc/systemd/system/${APP_NAME}.service"
HEALTH_CHECK_URL="${HEALTH_CHECK_URL:-http://127.0.0.1:${BACKEND_PORT}/openapi.json}"
HEALTH_CHECK_TIMEOUT="${HEALTH_CHECK_TIMEOUT:-10}"
STAGING_DIR=""

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info() { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }

cleanup() {
    if [[ -n "${STAGING_DIR}" && -d "${STAGING_DIR}" ]]; then
        rm -rf "${STAGING_DIR}"
    fi
}
trap cleanup EXIT

usage() {
    echo "Wujie-Jilin-Admin standalone 后端部署脚本"
    echo ""
    echo "用法: $0 <command> [options]"
    echo ""
    echo "命令:"
    echo "  setup <package>     首次安装、迁移、安装服务并启动"
    echo "  deploy <package>    检查新包、备份旧版、迁移并重启"
    echo "  rollback            回滚到 standalone.previous，不回滚数据库"
    echo "  check               检查当前应用和包内迁移版本"
    echo "  migrate-current     查看数据库当前迁移版本"
    echo "  migrate-heads       查看当前后端包最新迁移版本"
    echo "  migrate             执行包内数据库迁移"
    echo "  health              执行 HTTP 健康检查"
    echo "  status              查看服务和版本目录状态"
    echo "  logs                跟踪 systemd 日志"
}

check_root() {
    if [[ ${EUID} -ne 0 ]]; then
        error "此命令需要 root 权限，请使用 sudo 运行"
        exit 1
    fi
}

check_prerequisites() {
    local command_name
    for command_name in tar systemctl runuser curl sed; do
        if ! command -v "${command_name}" &>/dev/null; then
            error "缺少系统依赖: ${command_name}"
            exit 1
        fi
    done
}

ensure_user() {
    if ! id -u "${APP_USER}" &>/dev/null; then
        info "创建运行用户: ${APP_USER}"
        useradd -r -s /bin/false -d "${PROJECT_DIR}" "${APP_USER}"
    fi
}

ensure_dirs() {
    mkdir -p "${BACKEND_DIR}/uploads" "${LOG_DIR}/uploads" "${LOG_DIR}"
    chown -R "${APP_USER}:${APP_GROUP}" "${BACKEND_DIR}/uploads" "${LOG_DIR}"
}

require_env() {
    if [[ ! -f "${ENV_FILE}" ]]; then
        error "环境配置不存在: ${ENV_FILE}"
        exit 1
    fi
}

require_standalone() {
    if [[ ! -f "${STANDALONE_DIR}/wujie-backend" ]]; then
        error "后端程序不存在: ${STANDALONE_DIR}/wujie-backend"
        exit 1
    fi
}

run_binary() {
    local binary="$1"
    shift
    cd "${BACKEND_DIR}"
    runuser -u "${APP_USER}" -- "${binary}" "$@"
}

require_package() {
    local package="$1"
    if [[ -z "${package}" || ! -f "${package}" ]]; then
        error "后端部署包不存在: ${package:-未指定}"
        exit 1
    fi

    PACKAGE_FILE="$(cd "$(dirname "${package}")" && pwd)/$(basename "${package}")"
    if ! tar -tzf "${PACKAGE_FILE}" standalone/wujie-backend &>/dev/null; then
        error "部署包缺少 standalone/wujie-backend: ${PACKAGE_FILE}"
        exit 1
    fi
}

stage_package() {
    STAGING_DIR="${BACKEND_DIR}/.standalone.staging.$$"
    mkdir -p "${STAGING_DIR}"
    tar -xzf "${PACKAGE_FILE}" -C "${STAGING_DIR}"

    info "检查新后端包"
    run_binary "${STAGING_DIR}/standalone/wujie-backend" --check
    run_binary "${STAGING_DIR}/standalone/wujie-backend" --migrate-heads
}

install_service() {
    info "安装 systemd 服务: ${APP_NAME}"
    sed \
        -e "s|/opt/wujie-cloud/backend|${BACKEND_DIR}|g" \
        -e "s|/var/log/wujie_cloud|${LOG_DIR}|g" \
        -e "s|User=wujie|User=${APP_USER}|g" \
        -e "s|Group=wujie|Group=${APP_GROUP}|g" \
        -e "s|Environment=HOST=127.0.0.1|Environment=HOST=${BACKEND_HOST}|g" \
        -e "s|Environment=PORT=8000|Environment=PORT=${BACKEND_PORT}|g" \
        -e "s|Environment=LOG_LEVEL=info|Environment=LOG_LEVEL=${LOG_LEVEL}|g" \
        "${SCRIPT_DIR}/wujie-cloud-standalone.service" \
        > "${SERVICE_FILE}"
    systemctl daemon-reload
}

start_and_check() {
    info "启动 ${APP_NAME}"
    systemctl enable "${APP_NAME}"
    systemctl restart "${APP_NAME}"

    local attempt
    for attempt in {1..10}; do
        if curl -sf -o /dev/null -m "${HEALTH_CHECK_TIMEOUT}" "${HEALTH_CHECK_URL}"; then
            info "部署成功，健康检查通过: ${HEALTH_CHECK_URL}"
            return 0
        fi
        sleep 1
    done

    error "健康检查失败: ${HEALTH_CHECK_URL}"
    error "请检查 journalctl -u ${APP_NAME}；如 OpenAPI 已关闭，请配置 HEALTH_CHECK_URL"
    return 1
}

cmd_setup() {
    check_root
    check_prerequisites
    ensure_user
    ensure_dirs
    require_env
    require_package "$1"

    if [[ -e "${STANDALONE_DIR}" ]]; then
        error "当前后端目录已存在，请使用 deploy 命令: ${STANDALONE_DIR}"
        exit 1
    fi

    stage_package
    mv "${STAGING_DIR}/standalone" "${STANDALONE_DIR}"
    rm -rf "${STAGING_DIR}"
    STAGING_DIR=""
    chown -R "root:${APP_GROUP}" "${STANDALONE_DIR}"

    install_service
    info "执行包内数据库迁移"
    warn "请确认已备份数据库且目标为 ${ENV_FILE} 中配置的数据库"
    run_binary "${STANDALONE_DIR}/wujie-backend" --migrate
    start_and_check
}

cmd_deploy() {
    local retired_dir="${BACKEND_DIR}/standalone.retired"

    check_root
    check_prerequisites
    ensure_user
    ensure_dirs
    require_env
    require_standalone
    require_package "$1"

    if [[ ! -f "${SERVICE_FILE}" ]]; then
        error "systemd 服务不存在，请先执行 setup: ${SERVICE_FILE}"
        exit 1
    fi

    stage_package

    info "停止服务并切换后端版本"
    systemctl stop "${APP_NAME}"
    rm -rf "${retired_dir}"
    if [[ -d "${PREVIOUS_DIR}" ]]; then
        mv "${PREVIOUS_DIR}" "${retired_dir}"
    fi
    mv "${STANDALONE_DIR}" "${PREVIOUS_DIR}"
    mv "${STAGING_DIR}/standalone" "${STANDALONE_DIR}"
    rm -rf "${STAGING_DIR}"
    STAGING_DIR=""
    chown -R "root:${APP_GROUP}" "${STANDALONE_DIR}"

    info "执行包内数据库迁移"
    warn "请确认已备份数据库且目标为 ${ENV_FILE} 中配置的数据库"
    if ! run_binary "${STANDALONE_DIR}/wujie-backend" --migrate; then
        error "数据库迁移失败，自动回滚到上一版本并重启服务"
        cmd_rollback || true
        exit 1
    fi
    install_service
    if ! start_and_check; then
        error "新版本健康检查失败，自动回滚到上一版本并重启服务"
        cmd_rollback || true
        exit 1
    fi

    if ! publish_frontend "${PACKAGE_FILE}"; then
        warn "前端发布失败，线上前端可能仍为旧版本，请检查上方日志"
    fi
}

publish_frontend() {
    local backend_package="$1"
    local frontend_script="${SCRIPT_DIR}/frontend.sh"
    local frontend_dir="${FRONTEND_DIR:-${PROJECT_DIR}/frontend}"

    if [[ ! -f "${frontend_script}" ]]; then
        error "未找到前端发布脚本: ${frontend_script}"
        return 1
    fi
    if [[ ! -f "${frontend_dir}/package.json" && -f "${SCRIPT_DIR}/../frontend/package.json" ]]; then
        frontend_dir="$(cd "${SCRIPT_DIR}/../frontend" && pwd)"
    fi

    info "发布前端静态产物"
    PROJECT_DIR="${PROJECT_DIR}" \
        FRONTEND_DIR="${frontend_dir}" \
        BACKEND_PACKAGE="${backend_package}" \
        bash "${frontend_script}" publish
}

cmd_rollback() {
    local failed_dir="${BACKEND_DIR}/standalone.failed"

    check_root
    check_prerequisites
    ensure_dirs
    require_env
    require_standalone
    if [[ ! -f "${PREVIOUS_DIR}/wujie-backend" ]]; then
        error "没有可回滚的后端版本: ${PREVIOUS_DIR}"
        exit 1
    fi

    systemctl stop "${APP_NAME}"
    rm -rf "${failed_dir}"
    mv "${STANDALONE_DIR}" "${failed_dir}"
    mv "${PREVIOUS_DIR}" "${STANDALONE_DIR}"
    start_and_check
    warn "后端程序已回滚；数据库版本未改变"
}

cmd_check() {
    check_root
    check_prerequisites
    ensure_dirs
    require_env
    require_standalone
    run_binary "${STANDALONE_DIR}/wujie-backend" --check
    run_binary "${STANDALONE_DIR}/wujie-backend" --migrate-heads
}

cmd_migrate() {
    local action="$1"
    check_root
    check_prerequisites
    ensure_dirs
    require_env
    require_standalone
    run_binary "${STANDALONE_DIR}/wujie-backend" "${action}"
}

cmd_health() {
    curl -sf -m "${HEALTH_CHECK_TIMEOUT}" "${HEALTH_CHECK_URL}" >/dev/null
    info "健康检查通过: ${HEALTH_CHECK_URL}"
}

cmd_status() {
    systemctl status "${APP_NAME}" --no-pager || true
    echo ""
    echo "当前后端: ${STANDALONE_DIR}"
    echo "回滚版本: ${PREVIOUS_DIR}"
    systemctl is-active "${APP_NAME}" || true
}

cmd_logs() {
    journalctl -u "${APP_NAME}" -f --no-pager -n 100
}

case "${1:-}" in
    setup)
        [[ $# -eq 2 ]] || { error "用法: $0 setup <package>"; exit 1; }
        cmd_setup "$2"
        ;;
    deploy)
        [[ $# -eq 2 ]] || { error "用法: $0 deploy <package>"; exit 1; }
        cmd_deploy "$2"
        ;;
    rollback)
        [[ $# -eq 1 ]] || { error "rollback 不接受参数"; exit 1; }
        cmd_rollback
        ;;
    check)
        cmd_check
        ;;
    migrate-current|migrate-heads|migrate)
        cmd_migrate "--$1"
        ;;
    health)
        cmd_health
        ;;
    status)
        cmd_status
        ;;
    logs)
        cmd_logs
        ;;
    -h|--help|help)
        usage
        ;;
    *)
        error "未知命令: ${1:-}"
        usage
        exit 1
        ;;
esac
