#!/bin/bash
# 一键部署脚本 - 腾讯云轻量服务器
set -e

echo "==> 安装依赖..."
npm install --production=false  # 含 devDependencies (express/cors)

echo "==> 构建前端..."
npm run build

echo "==> 确保数据目录存在..."
mkdir -p dist/data

echo "==> 停止旧进程..."
if command -v pm2 &> /dev/null; then
  pm2 stop qrcode 2>/dev/null || true
  pm2 delete qrcode 2>/dev/null || true
fi

echo "==> 启动服务..."
if command -v pm2 &> /dev/null; then
  pm2 start server.js --name qrcode
  pm2 save
  echo "✅ 部署完成！访问 http://服务器IP:3000"
else
  node server.js
fi
