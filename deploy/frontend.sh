#!/usr/bin/env bash
# Wujie-Jilin-Admin 前端静态产物发布脚本
# 用法: ./frontend.sh publish [前端压缩包路径]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

PROJECT_DIR="${PROJECT_DIR:-$(cd "${SCRIPT_DIR}/.." && pwd)}"
FRONTEND_DIR="${FRONTEND_DIR:-${PROJECT_DIR}/frontend}"
WEB_ROOT="${WEB_ROOT:-/var/www/wujie-cloud}"
RELEASES_DIR="${RELEASES_DIR:-${WEB_ROOT}/releases}"
CURRENT_LINK="${CURRENT_LINK:-${WEB_ROOT}/current}"
# 直接覆盖的静态站点目录（优先级高于 /var/www/wujie-cloud 发行目录模式）
WEB_TARGET="${WEB_TARGET:-}"
# Nginx 配置无法识别时的兜底静态站点目录
FALLBACK_TARGET="${FALLBACK_TARGET:-}"
FRONTEND_PACKAGE="${FRONTEND_PACKAGE:-}"
BACKEND_PACKAGE="${BACKEND_PACKAGE:-}"
# 生产前端与页面同源，默认使用空前缀（由 Nginx 转发 /admin 等接口）
FRONTEND_BASE_URL="${FRONTEND_BASE_URL:-}"
RELEASE_NAME="${FRONTEND_VERSION:-web-$(date -u +%Y%m%dT%H%M%SZ)-$(git -C "${PROJECT_DIR}" rev-parse --short HEAD 2>/dev/null || echo nogit)}"

SOURCE_DIST=""
TEMP_EXTRACT=""

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info() { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }

cleanup() {
    if [[ -n "${TEMP_EXTRACT}" && -d "${TEMP_EXTRACT}" ]]; then
        rm -rf "${TEMP_EXTRACT}"
    fi
}
trap cleanup EXIT

usage() {
    echo "Wujie-Jilin-Admin 前端发布脚本"
    echo ""
    echo "用法: $0 publish [前端压缩包路径]"
    echo "      $0 publish-dist <dist目录>"
    echo ""
    echo "说明:"
    echo "  publish      优先使用指定的前端压缩包（含 dist/）；未指定时尝试同批次包，"
    echo "               其次在 frontend 源码目录执行 pnpm 构建，然后发布到静态站点目录。"
    echo "  publish-dist 直接发布已构建好的 dist 目录。"
    echo "  若 /var/www/wujie-cloud 存在或设置 WEB_ROOT，则使用 releases + current 软链接布局；"
    echo "  否则自动读取 Nginx 配置中 root 指向且 index.html 含 buildTime 标记的站点目录直接覆盖。"
}

detect_nginx_target() {
    local nginx_output="" conf candidate
    if command -v nginx &>/dev/null; then
        nginx_output="$(nginx -T 2>/dev/null || true)"
    fi
    if [[ -z "${nginx_output}" ]]; then
        for conf in /etc/nginx/nginx.conf /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/*; do
            [[ -f "${conf}" ]] || continue
            nginx_output+="$(cat "${conf}" 2>/dev/null || true)"$'\n'
        done
    fi

    while IFS= read -r candidate; do
        [[ -z "${candidate}" ]] && continue
        candidate="${candidate%;}"
        candidate="${candidate%\"}"
        candidate="${candidate#\"}"
        [[ "${candidate}" == *'$'* ]] && continue
        [[ -f "${candidate}/index.html" ]] || continue
        if grep -q 'name="buildTime"' "${candidate}/index.html" 2>/dev/null; then
            echo "${candidate}"
            return 0
        fi
    done < <(printf '%s\n' "${nginx_output}" | grep -Eo '^[[:space:]]*(root|alias)[[:space:]]+[^;]+' | awk '{print $2}' | sort -u)

    return 1
}

publish_dist_direct() {
    local target="$1"
    local source="${SOURCE_DIST}"
    local src_build_time dst_build_time entry name

    if [[ ! -f "${source}/index.html" ]]; then
        error "前端产物缺少 index.html: ${source}"
        return 1
    fi

    src_build_time="$(grep -oE 'name="buildTime" content="[^"]*"' "${source}/index.html" | head -1 || true)"
    dst_build_time="$(grep -oE 'name="buildTime" content="[^"]*"' "${target}/index.html" 2>/dev/null | head -1 || true)"
    if [[ -n "${src_build_time}" && "${src_build_time}" == "${dst_build_time}" ]]; then
        info "前端已是最新构建，无需覆盖: ${target} (${src_build_time})"
        return 0
    fi

    if ! mkdir -p "${target}" 2>/dev/null; then
        error "无法创建前端静态目录: ${target}"
        return 1
    fi

    # 先复制资源文件（assets 带 hash，旧文件保留不会影响页面），最后覆盖 index.html
    for entry in "${source}"/*; do
        [[ -e "${entry}" ]] || continue
        name="$(basename "${entry}")"
        [[ "${name}" == "index.html" ]] && continue
        if ! cp -a "${entry}" "${target}/"; then
            error "复制前端资源失败: ${entry} -> ${target}"
            return 1
        fi
    done
    if ! cp -a --remove-destination "${source}/index.html" "${target}/index.html"; then
        error "覆盖前端 index.html 失败: ${target}"
        return 1
    fi
    chmod -R a+rX "${target}" 2>/dev/null || warn "修改前端静态目录权限失败，继续"

    info "前端发布完成: ${target}"
    if [[ -n "${src_build_time}" ]]; then
        info "前端 buildTime: ${src_build_time}"
    fi
}

resolve_dist() {
    local package="${1:-}"

    if [[ -z "${package}" && -n "${FRONTEND_PACKAGE}" ]]; then
        package="${FRONTEND_PACKAGE}"
    fi

    if [[ -z "${package}" && -n "${BACKEND_PACKAGE}" && -f "${BACKEND_PACKAGE}" ]]; then
        local package_dir package_name
        package_dir="$(cd "$(dirname "${BACKEND_PACKAGE}")" && pwd)"
        package_name="$(basename "${BACKEND_PACKAGE}")"
        if [[ "${package_name}" == backend-* ]]; then
            package="${package_dir}/frontend-${package_name#backend-}"
        fi
    fi

    if [[ -n "${package}" ]]; then
        if [[ -f "${package}" ]]; then
            info "使用前端部署包: ${package}"
            TEMP_EXTRACT="$(mktemp -d)"
            tar -xzf "${package}" -C "${TEMP_EXTRACT}"
            if [[ -f "${TEMP_EXTRACT}/dist/index.html" ]]; then
                SOURCE_DIST="${TEMP_EXTRACT}/dist"
                return 0
            fi
            if [[ -f "${TEMP_EXTRACT}/index.html" ]]; then
                SOURCE_DIST="${TEMP_EXTRACT}"
                return 0
            fi
            error "前端部署包缺少 index.html: ${package}"
            return 1
        fi
        warn "前端部署包不存在，将尝试从源码构建: ${package}"
    fi

    if [[ -f "${FRONTEND_DIR}/package.json" ]]; then
        if ! command -v node &>/dev/null || ! command -v pnpm &>/dev/null; then
            error "未找到前端部署包，且缺少 node/pnpm，无法从源码构建前端: ${FRONTEND_DIR}"
            return 1
        fi
        info "安装前端依赖"
        if ! (cd "${FRONTEND_DIR}" && pnpm install --frozen-lockfile); then
            error "前端依赖安装失败"
            return 1
        fi
        info "构建前端生产产物"
        if ! (cd "${FRONTEND_DIR}" && VITE_SERVICE_BASE_URL="${FRONTEND_BASE_URL}" pnpm build); then
            error "前端构建失败"
            return 1
        fi
        if [[ -f "${FRONTEND_DIR}/dist/index.html" ]]; then
            SOURCE_DIST="${FRONTEND_DIR}/dist"
            return 0
        fi
        error "前端构建产物不完整: ${FRONTEND_DIR}/dist/index.html"
        return 1
    fi

    error "未找到前端源码或前端部署包，无法发布前端: ${FRONTEND_DIR}"
    return 1
}

publish_dist() {
    local target=""
    if [[ -n "${WEB_TARGET}" ]]; then
        target="${WEB_TARGET}"
    elif [[ -d "${WEB_ROOT}" || -L "${CURRENT_LINK}" ]]; then
        target=""
    else
        target="$(detect_nginx_target || true)"
        if [[ -z "${target}" && -n "${FALLBACK_TARGET}" ]]; then
            target="${FALLBACK_TARGET}"
        fi
        if [[ -z "${target}" ]]; then
            error "未找到 /var/www/wujie-cloud 且无法从 Nginx 配置识别前端静态目录，可通过 WEB_TARGET 指定"
            return 1
        fi
    fi

    if [[ -n "${target}" ]]; then
        publish_dist_direct "${target}"
        return 0
    fi

    local release_dir="${RELEASES_DIR}/${RELEASE_NAME}"
    local suffix=1

    while [[ -e "${release_dir}" ]]; do
        release_dir="${RELEASES_DIR}/${RELEASE_NAME}-${suffix}"
        suffix=$((suffix + 1))
    done

    mkdir -p "${release_dir}"
    cp -a "${SOURCE_DIST}/." "${release_dir}/"
    chmod -R a+rX "${release_dir}"
    if id -u www-data &>/dev/null; then
        chown -R www-data:www-data "${release_dir}" || warn "修改前端发布目录属主失败，继续"
    fi
    if id -u nginx &>/dev/null; then
        chmod -R a+rX "${release_dir}"
    fi

    mkdir -p "$(dirname "${CURRENT_LINK}")"
    ln -sfn "${release_dir}" "${CURRENT_LINK}"

    local build_time
    build_time="$(grep -oE 'name="buildTime" content="[^"]*"' "${release_dir}/index.html" | head -1 || true)"
    info "前端发布完成: ${release_dir}"
    info "当前软链接: ${CURRENT_LINK} -> ${release_dir}"
    if [[ -n "${build_time}" ]]; then
        info "前端 buildTime: ${build_time}"
    fi
}

publish_prebuilt_dist() {
    local dist_dir="${1:-}"
    if [[ -z "${dist_dir}" || ! -f "${dist_dir}/index.html" ]]; then
        error "dist 目录无效或缺少 index.html: ${dist_dir:-未指定}"
        return 1
    fi
    SOURCE_DIST="$(cd "${dist_dir}" && pwd)"
    publish_dist
}

main() {
    local command="${1:-}"
    shift || true

    case "${command}" in
        publish)
            resolve_dist "${1:-}"
            publish_dist
            ;;
        publish-dist)
            publish_prebuilt_dist "${1:-}"
            ;;
        -h|--help|help|"")
            usage
            [[ -n "${command}" ]]
            ;;
        *)
            error "未知命令: ${command}"
            usage
            exit 1
            ;;
    esac
}

main "$@"
