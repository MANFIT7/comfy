import * as fs from "fs";
import * as path from "path";

// FIX: Import FormData dengan benar (tanpa *)
import FormData from "form-data";

// Types
interface WanAnimateInputs {
  reference_image: Buffer;
  reference_video: Buffer;
  positive_prompt: string;
  negative_prompt?: string;
  video_width?: number;
  video_height?: number;
  video_length_frames?: number;
  seed?: number;
  steps?: number;
  cfg_scale?: number;
}

// API Client
class ComfyUIApiClient {
  constructor(private baseUrl: string) {}

  async uploadFile(fileBuffer: Buffer, filename: string): Promise<string> {
    const form = new FormData();
    form.append("image", fileBuffer, {
      filename,
      contentType: "application/octet-stream",
    });

    console.log(`📤 Uploading ${filename} to ${this.baseUrl}/upload...`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 detik timeout

    try {
      const response = await fetch(`${this.baseUrl}/upload`, {
        method: "POST",
        headers: form.getHeaders(),
        body: form,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status} - ${response.statusText}`);
      }

      const result = await response.json();
      console.log(`✅ Uploaded: ${result.name}`);
      return result.name;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  async queueWorkflow(workflow: any): Promise<{ prompt_id: string }> {
    console.log("📤 Sending workflow to queue...");
    console.log("📋 Workflow structure:", JSON.stringify(workflow, null, 2).substring(0, 500) + "...");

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

  async waitForCompletion(promptId: string): Promise<any> {
    let lastStatus = "";
    while (true) {
      const response = await fetch(`${this.baseUrl}/history/${promptId}`);
      const history = await response.json();
      const job = history[promptId];

      if (!job) throw new Error("Job not found");

      const status = job.status.status_str;
      if (status !== lastStatus) {
        console.log(`⏳ Status: ${status}`);
        lastStatus = status;
      }

      if (job.status.completed) {
        console.log("✅ Job completed!");
        return job;
      }
      if (status === "error") {
        throw new Error("❌ Job failed");
      }

      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  getOutputUrl(filename: string): string {
    return `${this.baseUrl}/view?filename=${encodeURIComponent(filename)}&type=output`;
  }
}

// Workflow Builder - Mengikuti struktur NewComfyUiWorkflow.json dengan LoRa
class WanAnimateWorkflowBuilder {
  build(inputs: WanAnimateInputs, imageName: string, videoName: string): any {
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
          frame_load_cap: inputs.video_length_frames || 176,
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
      // Tambahkan LoRa
      "226_lora": {
        inputs: {
          unet: ["226", 0],
          lora_name: "wan2.2_animate_14B_relight_lora_bf16.safetensors",
          strength_model: 1.0,
          strength_clip: 1.0,
        },
        class_type: "LoraLoader",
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
          text: inputs.positive_prompt,
          clip: ["224", 0],
        },
        class_type: "CLIPTextEncode",
      },
      "228": {
        inputs: {
          text: inputs.negative_prompt || "blurry, low quality, distorted",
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
          width: inputs.video_width || 1080,
          height: inputs.video_height || 1920,
          length: inputs.video_length_frames || 176,
          batch_size: 1,
          flicker_scale: 4097,
          video_frame_offset: 0,
          continue_motion_max_frames: inputs.video_length_frames || 176,
        },
        class_type: "WanAnimateToVideo",
      },
      "324": {
        inputs: {
          model: ["226_lora", 0], // Gunakan model dengan LoRa
          positive: ["370", 0],
          negative: ["370", 1],
          latent_image: ["370", 2],
          seed: inputs.seed || Math.floor(Math.random() * 1e12),
          steps: inputs.steps || 20,
          cfg: inputs.cfg_scale || 4,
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

// Main Test
async function run() {
  console.log("🚀 Starting Wan Animate Video Generation...");

  const client = new ComfyUIApiClient("https://zqyh42lvmsz2qy-8188.proxy.runpod.net");
  const builder = new WanAnimateWorkflowBuilder();

  console.log("📂 Using pre-uploaded files...");

  // Gunakan file yang sudah ada di server (yang sebelumnya berhasil)
  const imageName = "myimage.png";
  const videoName = "myvideo.mp4";

  console.log(`📁 Using image: ${imageName}`);
  console.log(`📹 Using video: ${videoName}`);

  const inputs: WanAnimateInputs = {
    reference_image: fs.readFileSync("./myimage.jpeg"),
    reference_video: fs.readFileSync("./myvideo.mp4"),
    positive_prompt: "photorealistic video of blond women wearing navy blue bikini",
    video_width: 1080,
    video_height: 1920,
    video_length_frames: 176, // 16 fps * 11 detik = 176 frames
    seed: 123456789,
    steps: 20,
  };

  const workflow = builder.build(inputs, imageName, videoName);
  console.log("📋 Queuing workflow...");
  const { prompt_id } = await client.queueWorkflow(workflow);
  console.log(`⏳ Processing... ${prompt_id}`);

  const result = await client.waitForCompletion(prompt_id);

  const outputNode = result.outputs["462"];
  if (outputNode?.video?.[0]?.filename) {
    const videoUrl = client.getOutputUrl(outputNode.video[0].filename);
    console.log("✅ SUCCESS! Download:", videoUrl);
  } else if (outputNode?.gifs?.[0]?.filename) {
    const videoUrl = client.getOutputUrl(outputNode.gifs[0].filename);
    console.log("✅ SUCCESS! Download:", videoUrl);
  } else {
    console.log("❌ No video output. Result:", JSON.stringify(result, null, 2));
  }
}

run().catch(console.error);