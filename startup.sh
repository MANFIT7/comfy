#!/bin/bash

# ComfyUI Serverless Startup Script for RunPod
set -e

echo "🚀 Starting ComfyUI Serverless Worker..."

# Set working directory
cd /comfyui

# Environment setup
export PYTHONPATH="/comfyui:$PYTHONPATH"
export CUDA_VISIBLE_DEVICES=0

# Memory optimization for serverless
export PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True"
export CUDA_LAUNCH_BLOCKING=1

# Download models if needed (only on first run or when requested)
if [ "$DOWNLOAD_MODELS" = "true" ] || [ ! -f "models/checkpoints/.models_downloaded" ]; then
    echo "📦 Downloading essential models..."
    python download_models.py
    touch models/checkpoints/.models_downloaded
fi

# Check if models exist
if [ ! -f "models/checkpoints/wan2.2_animate_14B_bf16.safetensors" ]; then
    echo "⚠️  Warning: Wan Animate model not found. Please upload models to the models directory."
fi

# Clean up any existing temp files
rm -rf temp/*
rm -rf output/*

# Start ComfyUI in server mode for RunPod
echo "🔧 Starting ComfyUI server..."
python -c "
import sys
sys.path.insert(0, '/comfyui')

import folder_paths
import execution
import server
import comfy.cli_args as cli_args

# Set up server configuration for serverless
cli_args.args.listen = '0.0.0.0'
cli_args.args.port = 8188
cli_args.args.enable_cors_header = '*'

# Initialize paths
folder_paths.set_output_directory('/comfyui/output')
folder_paths.set_input_directory('/comfyui/input')
folder_paths.set_temp_directory('/comfyui/temp')

print('✅ ComfyUI server initialized')
print(f'🌐 Server listening on 0.0.0.0:8188')
print(f'📁 Output directory: {folder_paths.get_output_directory()}')
print(f'📁 Input directory: {folder_paths.get_input_directory()}')
print(f'📁 Temp directory: {folder_paths.get_temp_directory()}')

# Start the server
server_instance = server.PromptServer(cli_args.args)
"

# Start RunPod handler in the background
echo "🎯 Starting RunPod handler..."
python handler.py &
HANDLER_PID=$!

# Health check loop
echo "💚 Health check started..."
while true; do
    if curl -f http://localhost:8188/ >/dev/null 2>&1; then
        echo "✅ ComfyUI server healthy"
    else
        echo "❌ ComfyUI server unhealthy, restarting..."
        kill $HANDLER_PID 2>/dev/null || true
        sleep 5
        python handler.py &
        HANDLER_PID=$!
    fi
    sleep 30
done