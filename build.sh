#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="${FRONTEND_DIR:-${SCRIPT_DIR}/frontend}"
BACKEND_DIR="${BACKEND_DIR:-${SCRIPT_DIR}/backend}"
BACKEND_BUILD_DIR="${BACKEND_BUILD_DIR:-${BACKEND_DIR}/.nuitka}"
NUITKA_JOBS="${NUITKA_JOBS:-2}"
PACKAGE_DIR="${PACKAGE_DIR:-${SCRIPT_DIR}/dist-packages}"
BUILD_TARGET="all"
OUTPUT_DIR=""
BUILD_TIMESTAMP=""
GIT_COMMIT=""

info() {
    echo "[INFO] $*"
}

error() {
    echo "[ERROR] $*" >&2
}

usage() {
    echo "前后端生产环境编译打包"
    echo ""
    echo "用法: $0 [--frontend-only|--backend-only] [output_dir]"
    echo ""
    echo "参数:"
    echo "  --frontend-only  仅构建前端"
    echo "  --backend-only   仅使用 Nuitka standalone 构建后端"
    echo "  output_dir       压缩包输出目录，优先级高于 PACKAGE_DIR"
    echo ""
    echo "环境变量:"
    echo "  FRONTEND_DIR       前端项目目录，默认 ${SCRIPT_DIR}/frontend"
    echo "  BACKEND_DIR        后端项目目录，默认 ${SCRIPT_DIR}/backend"
    echo "  BACKEND_BUILD_DIR  Nuitka 构建目录，默认 ${SCRIPT_DIR}/backend/.nuitka"
    echo "  NUITKA_JOBS        C 编译并发数，默认 2"
    echo "  PACKAGE_DIR        压缩包输出目录，默认 ${SCRIPT_DIR}/dist-packages"
}

check_command() {
    if ! command -v "$1" &>/dev/null; then
        error "缺少依赖: $1"
        exit 1
    fi
}

prepare_build() {
    local output_dir="${1:-${PACKAGE_DIR}}"

    check_command tar
    mkdir -p "${output_dir}"
    OUTPUT_DIR="$(cd "${output_dir}" && pwd)"
    BUILD_TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
    GIT_COMMIT="$(git -C "${SCRIPT_DIR}" rev-parse --short HEAD 2>/dev/null || echo nogit)"
}

package_artifact() {
    local source_parent="$1"
    local source_name="$2"
    local artifact_prefix="$3"
    local package_name package_path temp_package package_size

    package_name="${artifact_prefix}-${BUILD_TIMESTAMP}-${GIT_COMMIT}.tar.gz"
    package_path="${OUTPUT_DIR}/${package_name}"
    temp_package="${package_path}.tmp.$$"

    if [[ -e "${package_path}" ]]; then
        error "压缩包已存在: ${package_path}"
        exit 1
    fi

    if ! tar \
        --exclude='graphify-out' \
        --exclude='*/graphify-out' \
        --exclude='.graphify_*' \
        --exclude='*/.graphify_*' \
        -czf "${temp_package}" -C "${source_parent}" "${source_name}"; then
        rm -f "${temp_package}"
        error "打包失败: ${artifact_prefix}"
        exit 1
    fi
    mv "${temp_package}" "${package_path}"

    package_size="$(du -h "${package_path}" | cut -f1)"
    info "打包完成: ${package_path}"
    info "压缩包大小: ${package_size}"
}

build_frontend() {
    check_command pnpm

    if [[ ! -f "${FRONTEND_DIR}/package.json" ]]; then
        error "前端目录无效，未找到 ${FRONTEND_DIR}/package.json"
        exit 1
    fi
    FRONTEND_DIR="$(cd "${FRONTEND_DIR}" && pwd)"

    info "前端目录: ${FRONTEND_DIR}"
    info "安装前端依赖"
    (
        cd "${FRONTEND_DIR}"
        pnpm install --frozen-lockfile
    )

    info "编译生产环境前端"
    (
        cd "${FRONTEND_DIR}"
        pnpm build
    )

    if [[ ! -f "${FRONTEND_DIR}/dist/index.html" ]]; then
        error "构建产物不完整，未找到 ${FRONTEND_DIR}/dist/index.html"
        exit 1
    fi

    package_artifact "${FRONTEND_DIR}" dist frontend
}

build_backend() {
    local compiled_dir binary generated_file migration_file relative_path module_name
    local -a nuitka_args

    check_command uv

    if [[ ! -f "${BACKEND_DIR}/standalone_main.py" || ! -f "${BACKEND_DIR}/pyproject.toml" ]]; then
        error "后端目录无效，未找到 standalone_main.py 或 pyproject.toml: ${BACKEND_DIR}"
        exit 1
    fi
    if [[ ! -d "${BACKEND_DIR}/static/captcha" ]]; then
        error "后端运行资源缺失: ${BACKEND_DIR}/static/captcha"
        exit 1
    fi

    BACKEND_DIR="$(cd "${BACKEND_DIR}" && pwd)"
    mkdir -p "${BACKEND_BUILD_DIR}"
    BACKEND_BUILD_DIR="$(cd "${BACKEND_BUILD_DIR}" && pwd)"

    info "后端目录: ${BACKEND_DIR}"
    info "安装后端构建依赖"
    (
        cd "${BACKEND_DIR}"
        uv sync --frozen --group build
    )

    nuitka_args=(
        --standalone
        --assume-yes-for-downloads
        --remove-output
        "--jobs=${NUITKA_JOBS}"
        --output-filename=smilex-backend
        "--output-dir=${BACKEND_BUILD_DIR}"
        --include-package=app
        --include-package=core
        --include-package=database
        --include-package=modules
        --include-package=plugins
        --include-package=imageio_ffmpeg
        --include-package-data=imageio_ffmpeg
        --include-package-data=aliyunsdkcore
        "--include-data-dir=${BACKEND_DIR}/config=config"
        "--include-data-dir=${BACKEND_DIR}/static=static"
        "--include-data-dir=${BACKEND_DIR}/database/seed_assets=database/seed_assets"
    )

    for generated_file in "${BACKEND_DIR}"/grpc/generated/*/*_pb2*.py; do
        [[ -f "${generated_file}" ]] || continue
        relative_path="${generated_file#"${BACKEND_DIR}/grpc/generated/"}"
        nuitka_args+=("--include-data-files=${generated_file}=grpc/generated/${relative_path}")
    done

    for migration_file in "${BACKEND_DIR}/database/alembic/versions/"*.py; do
        [[ -f "${migration_file}" ]] || continue
        module_name="${migration_file##*/}"
        module_name="${module_name%.py}"
        nuitka_args+=("--include-module=database.alembic.versions.${module_name}")
    done

    info "使用 Nuitka standalone 编译后端"
    (
        cd "${BACKEND_DIR}"
        uv run --frozen --group build python -m nuitka "${nuitka_args[@]}" standalone_main.py
    )

    compiled_dir="${BACKEND_BUILD_DIR}/standalone_main.dist"
    binary="${compiled_dir}/smilex-backend"
    if [[ ! -f "${binary}" && ! -f "${binary}.exe" ]]; then
        error "后端编译产物不完整，未找到 smilex-backend"
        exit 1
    fi

    rm -rf "${BACKEND_BUILD_DIR}/standalone"
    mv "${compiled_dir}" "${BACKEND_BUILD_DIR}/standalone"

    binary="${BACKEND_BUILD_DIR}/standalone/smilex-backend"
    if [[ -f "${binary}.exe" ]]; then
        binary="${binary}.exe"
    fi

    info "检查编译后的后端应用"
    (
        cd "${BACKEND_DIR}"
        LOG__DIR="${BACKEND_BUILD_DIR}/check-logs" "${binary}" --check
    )

    info "检查包内 Alembic 迁移版本"
    (
        cd "${BACKEND_DIR}"
        LOG__DIR="${BACKEND_BUILD_DIR}/check-logs" "${binary}" --migrate-heads
    )

    package_artifact "${BACKEND_BUILD_DIR}" standalone backend
}

case "${1:-}" in
    -h|--help|help)
        usage
        exit 0
        ;;
    --frontend-only)
        BUILD_TARGET="frontend"
        shift
        ;;
    --backend-only)
        BUILD_TARGET="backend"
        shift
        ;;
    --*)
        error "未知参数: $1"
        usage
        exit 1
        ;;
esac

if [[ $# -gt 1 ]]; then
    error "参数过多"
    usage
    exit 1
fi

prepare_build "${1:-}"

if [[ "${BUILD_TARGET}" == "all" || "${BUILD_TARGET}" == "frontend" ]]; then
    build_frontend
fi

if [[ "${BUILD_TARGET}" == "all" || "${BUILD_TARGET}" == "backend" ]]; then
    build_backend
fi
