#!/usr/bin/env python3
"""
Model Downloader for ComfyUI Wan Animate Setup
Download essential models for video generation and face swapping
"""

import os
import sys
import requests
import hashlib
from pathlib import Path
import json
import time

# Add ComfyUI to path
sys.path.insert(0, '/comfyui')

def download_file(url, filepath, expected_sha256=None, max_retries=3):
    """Download file with retry logic and hash verification"""
    filepath = Path(filepath)
    filepath.parent.mkdir(parents=True, exist_ok=True)

    for attempt in range(max_retries):
        try:
            print(f"📥 Downloading {filepath.name} (attempt {attempt + 1}/{max_retries})...")

            response = requests.get(url, stream=True, timeout=60)
            response.raise_for_status()

            total_size = int(response.headers.get('content-length', 0))
            downloaded_size = 0

            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    if chunk:
                        f.write(chunk)
                        downloaded_size += len(chunk)

                        if total_size > 0:
                            progress = (downloaded_size / total_size) * 100
                            print(f"\rProgress: {progress:.1f}%", end='', flush=True)

            print(f"\n✅ Downloaded: {filepath}")

            # Verify hash if provided
            if expected_sha256:
                actual_hash = calculate_sha256(filepath)
                if actual_hash.lower() != expected_sha256.lower():
                    print(f"❌ Hash mismatch for {filepath.name}")
                    print(f"Expected: {expected_sha256}")
                    print(f"Actual: {actual_hash}")
                    filepath.unlink()  # Remove corrupted file
                    continue
                else:
                    print(f"✅ Hash verified for {filepath.name}")

            return True

        except Exception as e:
            print(f"❌ Download failed: {e}")
            if filepath.exists():
                filepath.unlink()  # Remove incomplete file
            time.sleep(2 ** attempt)  # Exponential backoff

    return False

def calculate_sha256(filepath):
    """Calculate SHA256 hash of a file"""
    sha256_hash = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(4096), b""):
            sha256_hash.update(chunk)
    return sha256_hash.hexdigest()

def get_model_list():
    """Return list of essential models for Wan Animate setup"""
    return [
        # Core Wan Animate Models
        {
            "name": "Wan2.2 Animate UNET",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/wan2.2_animate_14B_bf16.safetensors",
            "path": "models/unet/wan2.2_animate_14B_bf16.safetensors",
            "sha256": None,
            "description": "Main UNET model for Wan Animate video generation"
        },
        {
            "name": "Wan2.2 T2V Low Noise UNET",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/wan2.2_t2v_low_noise_14B_fp16.safetensors",
            "path": "models/unet/wan2.2_t2v_low_noise_14B_fp16.safetensors",
            "sha256": None,
            "description": "UNET model for text-to-video with low noise"
        },
        {
            "name": "Wan2.2 Animate VAE",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/wan_2.1_vae.safetensors",
            "path": "models/vae/wan_2.1_vae.safetensors",
            "sha256": None,
            "description": "VAE decoder for Wan Animate"
        },
        {
            "name": "Wan2.2 Animate CLIP",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
            "path": "models/clip/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
            "sha256": None,
            "description": "UMT5 CLIP model for Wan Animate"
        },
        {
            "name": "Wan2.2 Animate CLIP Vision",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/clip_vision_h.safetensors",
            "path": "models/clip_vision/clip_vision_h.safetensors",
            "sha256": None,
            "description": "CLIP Vision model for image encoding"
        },

        # LoRA Models
        {
            "name": "Wan2.2 Animate LoRa (Relight)",
            "url": "https://huggingface.co/WAN-LLM/WAN2.2-ANIMATE/resolve/main/wan2.2_animate_14B_relight_lora_bf16.safetensors",
            "path": "models/loras/wan2.2_animate_14B_relight_lora_bf16.safetensors",
            "sha256": None,
            "description": "LoRa for relighting in Wan Animate"
        },
        {
            "name": "LightX2V Low Noise LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/i2v_lightx2v_low_noise_model.safetensors",
            "path": "models/loras/i2v_lightx2v_low_noise_model.safetensors",
            "sha256": None,
            "description": "LightX2V low noise LoRa for image-to-video"
        },
        {
            "name": "LightX2V High Noise LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/i2v_lightx2v_high_noise_model.safetensors",
            "path": "models/loras/i2v_lightx2v_high_noise_model.safetensors",
            "sha256": None,
            "description": "LightX2V high noise LoRa for image-to-video"
        },
        {
            "name": "T2V LightX2V Low Noise LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/t2v_lightx2v_low_noise_model.safetensors",
            "path": "models/loras/t2v_lightx2v_low_noise_model.safetensors",
            "sha256": None,
            "description": "LightX2V low noise LoRa for text-to-video"
        },
        {
            "name": "T2V LightX2V High Noise LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/t2v_lightx2v_high_noise_model.safetensors",
            "path": "models/loras/t2v_lightx2v_high_noise_model.safetensors",
            "sha256": None,
            "description": "LightX2V high noise LoRa for text-to-video"
        },
        {
            "name": "RealESRGAN LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/RealESRGAN_x4plus.safetensors",
            "path": "models/loras/RealESRGAN_x4plus.safetensors",
            "sha256": None,
            "description": "RealESRGAN x4 upscaling LoRa"
        },
        {
            "name": "Sadie01 Low Noise LoRa",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/Sadie01_LowNoise.safetensors",
            "path": "models/loras/Sadie01_LowNoise.safetensors",
            "sha256": None,
            "description": "Sadie character LoRa with low noise"
        },
        {
            "name": "Breasts LoRa High Noise",
            "url": "https://huggingface.co/fffiloni/Wan-Animate/resolve/main/BreastsLoRA_ByHearmemanAI_HighNoise-000070.safetensors",
            "path": "models/loras/BreastsLoRA_ByHearmemanAI_HighNoise-000070.safetensors",
            "sha256": None,
            "description": "Character enhancement LoRa with high noise"
        },

        # Video Processing Models
        {
            "name": "2x LiveAction Upscaler",
            "url": "https://huggingface.co/PeterD2/2xLiveActionV1/resolve/main/2xLiveActionV1_SPAN_490000.pth",
            "path": "models/upscale_models/2xLiveActionV1_SPAN_490000.pth",
            "sha256": None,
            "description": "2x LiveAction upscaling model for video enhancement"
        },
        {
            "name": "RealESRGAN Upscaler",
            "url": "https://huggingface.co/gemasai/real-esrg-anime-6b/resolve/main/real_esrg_anime_6b.safetensors",
            "path": "models/upscale_models/real_esrg_anime_6b.safetensors",
            "sha256": None,
            "description": "RealESRGAN upscaling model for anime/video enhancement"
        },
        {
            "name": "RIFE Frame Interpolation",
            "url": "https://huggingface.co/EpitomeML/rife-v4/resolve/main/rife49.pth",
            "path": "custom_nodes/ComfyUI-Frame-Interpolation/ckpts/rife/rife49.pth",
            "sha256": None,
            "description": "RIFE v4.9 frame interpolation model"
        },

        # ONNX Models for Pose Estimation
        {
            "name": "ViTPose Wholebody",
            "url": "https://huggingface.co/Kenny1000000/vitpose/resolve/main/vitpose_h_wholebody_model.onnx",
            "path": "custom_nodes/comfyui_controlnet_aux/ckpts/onnx/vitpose_h_wholebody_model.onnx",
            "sha256": None,
            "description": "ViTPose wholebody pose estimation ONNX model"
        },
        {
            "name": "YOLOv10m Detection",
            "url": "https://huggingface.co/alexsun89/yolov10m/resolve/main/yolov10m.onnx",
            "path": "custom_nodes/comfyui_controlnet_aux/ckpts/onnx/yolov10m.onnx",
            "sha256": None,
            "description": "YOLOv10m object detection ONNX model"
        },
        {
            "name": "YOLOX-L Detection",
            "url": "https://huggingface.co/yzd-v/yolox/resolve/main/yolox_l.onnx",
            "path": "custom_nodes/comfyui_controlnet_aux/ckpts/onnx/yolox_l.onnx",
            "sha256": None,
            "description": "YOLOX-L object detection ONNX model"
        },

        # SAM2 Segmentation Model
        {
            "name": "SAM2.1 Hiera Base Plus",
            "url": "https://huggingface.co/haoxins/SAM2/resolve/main/sam2.1_hiera_base_plus.safetensors",
            "path": "models/sam2/sam2.1_hiera_base_plus.safetensors",
            "sha256": None,
            "description": "SAM2.1 segmentation model"
        },

        # Face Models
        {
            "name": "FaceRestore GFPGAN",
            "url": "https://huggingface.co/TencentARC/GFPGAN/resolve/main/GFPGANv1.4.pth",
            "path": "models/facerestore_models/GFPGANv1.4.pth",
            "sha256": None,
            "description": "Face restoration model"
        },
        {
            "name": "InsightFace Buffalo L",
            "url": "https://huggingface.co/ezioruan/inswapper_128.onnx/resolve/main/inswapper_128.onnx",
            "path": "models/insightface/inswapper_128.onnx",
            "sha256": None,
            "description": "InsightFace model for face swapping"
        }
    ]

def check_existing_models():
    """Check which models already exist"""
    existing_models = []
    missing_models = []

    for model in get_model_list():
        model_path = Path("/comfyui") / model["path"]
        if model_path.exists():
            existing_models.append(model["name"])
        else:
            missing_models.append(model)

    return existing_models, missing_models

def main():
    """Main download function"""
    print("📦 ComfyUI Model Downloader for Wan Animate")
    print("=" * 50)

    # Check existing models
    existing_models, missing_models = check_existing_models()

    if existing_models:
        print(f"✅ Found {len(existing_models)} existing models:")
        for model in existing_models:
            print(f"  - {model}")

    if not missing_models:
        print("🎉 All models are already downloaded!")
        return

    print(f"\n📥 Need to download {len(missing_models)} models:")
    for model in missing_models:
        print(f"  - {model['name']}: {model['description']}")

    # Download missing models
    success_count = 0
    for model in missing_models:
        model_path = Path("/comfyui") / model["path"]

        print(f"\n🔧 Downloading: {model['name']}")
        print(f"URL: {model['url']}")
        print(f"Path: {model_path}")

        if download_file(model["url"], model_path, model.get("sha256")):
            success_count += 1
            print(f"✅ Successfully downloaded: {model['name']}")
        else:
            print(f"❌ Failed to download: {model['name']}")

    print(f"\n📊 Download Summary:")
    print(f"✅ Successfully downloaded: {success_count}/{len(missing_models)} models")

    if success_count == len(missing_models):
        print("🎉 All downloads completed successfully!")
    else:
        print("⚠️  Some downloads failed. Please check the logs and try again.")
        sys.exit(1)

if __name__ == "__main__":
    main()