import * as fs from "fs";

// FIX: Import FormData dengan benar (tanpa *)
import FormData from "form-data";

// API Client sederhana
class ComfyUIApiClient {
  constructor(private baseUrl: string) {}

  async uploadFile(fileBuffer: Buffer, filename: string): Promise<string> {
    const form = new FormData();
    form.append("image", fileBuffer, {
      filename,
      contentType: "application/octet-stream",
    });

    console.log(`📤 Uploading ${filename} to ${this.baseUrl}/upload...`);

    try {
      const response = await fetch(`${this.baseUrl}/upload`, {
        method: "POST",
        headers: form.getHeaders(),
        body: form,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status} - ${response.statusText}`);
      }

      const result = await response.json();
      console.log(`✅ Uploaded: ${result.name}`);
      return result.name;
    } catch (error) {
      throw error;
    }
  }

  async queueWorkflow(workflow: any): Promise<{ prompt_id: string }> {
    console.log("📤 Sending workflow to queue...");

    const response = await fetch(`${this.baseUrl}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: workflow,
        client_id: "test-client",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Queue failed: ${response.status} - ${response.statusText}. Response: ${errorText}`);
    }

    const result = await response.json();
    console.log(`📋 Queued: ${result.prompt_id}`);
    return result;
  }
}

// Workflow Builder
class WanAnimateWorkflowBuilder {
  build(imageName: string, videoName: string): any {
    return {
      "311": {
        inputs: {
          image: imageName,
          upload: "image"
        },
        class_type: "LoadImage",
      },
      "417": {
        inputs: {
          video: videoName,
          force_rate: 16,
          frame_load_cap: 176,
          format: "Wan",
        },
        class_type: "VHS_LoadVideo",
      },
      "224": {
        inputs: {
          clip_name: "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
          type: "wan",
          device: "default",
        },
        class_type: "CLIPLoader",
      },
      "226": {
        inputs: {
          unet_name: "wan2.2_animate_14B_bf16.safetensors",
          weight_dtype: "default",
        },
        class_type: "UNETLoader",
      },
      "225": {
        inputs: { vae_name: "wan_2.1_vae.safetensors" },
        class_type: "VAELoader",
      },
      "317": {
        inputs: { clip_name: "clip_vision_h.safetensors" },
        class_type: "CLIPVisionLoader",
      },
      "227": {
        inputs: {
          text: "photorealistic video of blond women wearing navy blue bikini",
          clip: ["224", 0],
        },
        class_type: "CLIPTextEncode",
      },
      "228": {
        inputs: {
          text: "blurry, low quality, distorted",
          clip: ["224", 0],
        },
        class_type: "CLIPTextEncode",
      },
      "326": {
        inputs: {
          clip_vision: ["317", 0],
          image: ["311", 0],
          crop: "center",
        },
        class_type: "CLIPVisionEncode",
      },
      "370": {
        inputs: {
          positive: ["227", 0],
          negative: ["228", 0],
          vae: ["225", 0],
          clip_vision_output: ["326", 0],
          reference_image: ["311", 0],
          width: 1080,
          height: 1920,
          length: 176,
          batch_size: 1,
          flicker_scale: 4097,
          video_frame_offset: 0,
          continue_motion_max_frames: 176,
        },
        class_type: "WanAnimateToVideo",
      },
      "324": {
        inputs: {
          model: ["226", 0],
          positive: ["370", 0],
          negative: ["370", 1],
          latent_image: ["370", 2],
          seed: 123456789,
          steps: 20,
          cfg: 4,
          sampler_name: "euler",
          scheduler: "simple",
          denoise: 1.0,
        },
        class_type: "KSampler",
      },
      "269": {
        inputs: {
          samples: ["324", 0],
          vae: ["225", 0],
        },
        class_type: "VAEDecode",
      },
      "462": {
        inputs: {
          images: ["269", 0],
          frame_rate: 16,
          filename_prefix: "WanComfy",
          format: "video/h264-mp4",
          crf: 19,
          loop_count: 0,
          pingpong: false,
          save_output: true,
        },
        class_type: "VHS_VideoCombine",
      },
    };
  }
}

// Main Test - Tanpa polling
async function run() {
  console.log("🚀 Starting Wan Animate Video Generation...");

  const client = new ComfyUIApiClient("https://zqyh42lvmsz2qy-8188.proxy.runpod.net");
  const builder = new WanAnimateWorkflowBuilder();

  console.log("📂 Uploading files to server...");

  // Upload files to server first
  const imageName = await client.uploadFile(fs.readFileSync("./myimage.jpeg"), "myimage.jpeg");
  const videoName = await client.uploadFile(fs.readFileSync("./myvideo.mp4"), "myvideo.mp4");

  console.log(`📁 Uploaded image: ${imageName}`);
  console.log(`📹 Uploaded video: ${videoName}`);

  console.log("📋 Building workflow...");
  const workflow = builder.build(imageName, videoName);

  console.log("📤 Sending workflow to queue...");
  const { prompt_id } = await client.queueWorkflow(workflow);
  console.log(`✅ Queued successfully! Prompt ID: ${prompt_id}`);

  console.log("");
  console.log("🎉 Workflow berhasil dikirim ke server!");
  console.log("📋 Prompt ID:", prompt_id);
  console.log("💡 Untuk memeriksa status, kunjungi:");
  console.log(`   ${client.baseUrl}/history/${prompt_id}`);
  console.log("");
  console.log("📥 Jika berhasil, video bisa di download dari:");
  console.log(`   ${client.baseUrl}/view?filename=WanComfy_00001.mp4&type=output`);
}

run().catch(console.error);