#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

check_node() {
  if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "Node.js dan npm belum tersedia. Di Termux jalankan: pkg install nodejs-lts" >&2
    exit 1
  fi

  node -e '
    const [major, minor, patch] = process.versions.node.split(".").map(Number);
    const supported =
      (major === 22 && (minor > 22 || (minor === 22 && patch >= 2))) ||
      (major === 24 && (minor > 15 || (minor === 15 && patch >= 0))) ||
      major >= 26;
    if (!supported) {
      console.error("Versi Node.js " + process.versions.node + " tidak didukung.");
      console.error("Gunakan Node.js ^22.22.2, ^24.15.0, atau >=26 sesuai package.json.");
      process.exit(1);
    }
  '
}

install_dependencies() {
  check_node
  npm ci --no-audit --no-fund
}

ensure_dependencies() {
  check_node
  if [ ! -x node_modules/.bin/tsx ] || [ ! -x node_modules/.bin/vite ]; then
    install_dependencies
  fi
}

usage() {
  echo "Penggunaan: bash termux.sh {install|dev|build|start}"
  echo "  install  Pasang dependency"
  echo "  dev      Jalankan server lokal (default)"
  echo "  build    Buat build production"
  echo "  start    Jalankan build production"
}

case "${1:-dev}" in
  install)
    install_dependencies
    ;;
  dev)
    ensure_dependencies
    PORT="${PORT:-3000}" npm run dev
    ;;
  build)
    ensure_dependencies
    npm run build
    ;;
  start)
    check_node
    if [ ! -f dist/server.cjs ]; then
      echo "Build production belum ada. Jalankan: bash termux.sh build" >&2
      exit 1
    fi
    PORT="${PORT:-3000}" npm start
    ;;
  *)
    usage
    exit 2
    ;;
esac
