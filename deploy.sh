#!/bin/bash

cd /home/ec2-user/website
            
echo "Pulling latest code..."
git pull origin main

echo "Setting up backend..."
cd server
# Install uv once (into ~/.local/bin) if this machine doesn't have it yet
if ! command -v uv >/dev/null 2>&1 && [ ! -x "$HOME/.local/bin/uv" ]; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
fi
export PATH="$HOME/.local/bin:$PATH"
# Install exactly what uv.lock pins into server/.venv (uv fetches Python 3.14 if needed)
uv sync --frozen --no-dev

echo "Restarting FastAPI..."
sudo systemctl restart fastapi

echo "Building frontend..."
cd ../client
npm install
npm run build

echo "Deploying frontend to Nginx..."
sudo rm -rf /usr/share/nginx/html/*
sudo cp -r dist/* /usr/share/nginx/html/
cd ..

echo "Deployment complete!"