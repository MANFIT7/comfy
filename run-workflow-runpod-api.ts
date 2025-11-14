import * as https from "https";

// Types
interface WanAnimateInputs {
  positive_prompt: string;
  negative_prompt?: string;
  video_width?: number;
  video_height?: number;
  video_length_frames?: number;
  seed?: number;
  steps?: number;
  cfg_scale?: number;
}

// RunPod API Client
class RunPodApiClient {
  private apiKey: string;
  private endpointId: string;

  constructor(apiKey: string, endpointId: string) {
    this.apiKey = apiKey;
    this.endpointId = endpointId;
  }

  async runWorkflow(workflow: any): Promise<{ id: string }> {
    return new Promise((resolve, reject) => {
      console.log("📤 Sending workflow to RunPod API...");

      const data = JSON.stringify({
        input: {
          workflow: workflow
        }
      });

      const options = {
        hostname: "api.runpod.ai",
        port: 443,
        path: `/v2/${this.endpointId}/run`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Length": Buffer.byteLength(data),
        },
      };

      const req = https.request(options, (res) => {
        let responseData = "";

        res.on("data", (chunk) => {
          responseData += chunk;
        });

        res.on("end", () => {
          if (res.statusCode === 200) {
            const result = JSON.parse(responseData);
            console.log(`📋 Job submitted: ${result.id}`);
            resolve(result);
          } else {
            reject(new Error(`API request failed: ${res.statusCode} - ${responseData}`));
          }
        });
      });

      req.on("error", (error) => {
        reject(error);
      });

      req.write(data);
      req.end();
    });
  }

  async getStatus(jobId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: "api.runpod.ai",
        port: 443,
        path: `/v2/${this.endpointId}/status/${jobId}`,
        method: "GET",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
        },
      };

      const req = https.request(options, (res) => {
        let responseData = "";

        res.on("data", (chunk) => {
          responseData += chunk;
        });

        res.on("end", () => {
          if (res.statusCode === 200) {
            const result = JSON.parse(responseData);
            resolve(result);
          } else {
            reject(new Error(`Status check failed: ${res.statusCode} - ${responseData}`));
          }
        });
      });

      req.on("error", (error) => {
        reject(error);
      });

      req.end();
    });
  }

  async waitForCompletion(jobId: string): Promise<any> {
    let lastStatus = "";
    console.log("⏳ Waiting for job to complete...");

    let attempts = 0;
    const maxAttempts = 200;

    while (attempts < maxAttempts) {
      try {
        await new Promise((r) => setTimeout(r, 3000));

        const result = await this.getStatus(jobId);
        const status = result.status;

        if (status !== lastStatus) {
          console.log(`⏳ Status: ${status}`);
          lastStatus = status;
        }

        if (status === "COMPLETED") {
          console.log("✅ Job completed!");
          return result;
        }

        if (status === "FAILED") {
          console.log("❌ Job failed:", JSON.stringify(result, null, 2));
          throw new Error("Job failed");
        }

        attempts++;
      } catch (error: any) {
        if (error.message === "Job failed") {
          throw error;
        }
        console.log("⏳ Error checking status, retrying...");
        await new Promise((r) => setTimeout(r, 5000));
        attempts++;
      }
    }

    throw new Error("Timeout waiting for job completion");
  }
}

// Workflow Builder
class WanAnimateWorkflowBuilder {
  build(inputs: WanAnimateInputs, imageName: string, videoName: string): any {
    return {
      "224": {
        inputs: {
          clip_name: "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
          type: "wan",
          device: "default",
        },
        class_type: "CLIPLoader",
      },
      "225": {
        inputs: {
          vae_name: "wan_2.1_vae.safetensors"
        },
        class_type: "VAELoader",
      },
      "226": {
        inputs: {
          unet_name: "wan2.2_animate_14B_bf16.safetensors",
          weight_dtype: "default",
        },
        class_type: "UNETLoader",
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
      "311": {
        inputs: {
          image: imageName,
          upload: "image"
        },
        class_type: "LoadImage",
      },
      "317": {
        inputs: {
          clip_name: "clip_vision_h.safetensors"
        },
        class_type: "CLIPVisionLoader",
      },
      "326": {
        inputs: {
          clip_vision: ["317", 0],
          image: ["311", 0],
          crop: "center",
        },
        class_type: "CLIPVisionEncode",
      },
      "417": {
        inputs: {
          video: videoName,
          force_rate: 16,
          custom_width: 0,
          custom_height: 0,
          frame_load_cap: (inputs.video_length_frames || 128) + 32,
          skip_first_frames: 32,
          select_every_nth: 1,
          format: "Wan",
        },
        class_type: "VHS_LoadVideo",
      },
      "370": {
        inputs: {
          positive: ["227", 0],
          negative: ["228", 0],
          vae: ["225", 0],
          clip_vision_output: ["326", 0],
          reference_image: ["311", 0],
          face_video: ["417", 0],
          pose_video: ["417", 0],
          background_video: ["417", 0],
          width: inputs.video_width || 720,
          height: inputs.video_height || 1280,
          length: inputs.video_length_frames || 128,
          batch_size: 1,
          flicker_scale: 4097,
          video_frame_offset: 0,
          continue_motion_max_frames: inputs.video_length_frames || 128,
        },
        class_type: "WanAnimateToVideo",
      },
      "324": {
        inputs: {
          model: ["226", 0],
          positive: ["370", 0],
          negative: ["370", 1],
          latent_image: ["370", 2],
          seed: inputs.seed || Math.floor(Math.random() * 1e12),
          steps: inputs.steps || 8,
          cfg: inputs.cfg_scale || 1.5,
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

// Main
async function run() {
  console.log("🚀 Starting Wan Animate Video Generation via RunPod API...");

  const apiKey = process.env.RUNPOD_API_KEY;
  if (!apiKey) {
    console.error("Error: RUNPOD_API_KEY environment variable not set.");
    process.exit(1);
  }
  const endpointId = "ns0kzuko048dbt";

  const client = new RunPodApiClient(apiKey, endpointId);
  const builder = new WanAnimateWorkflowBuilder();

  // Gunakan file yang sudah di-upload
  const imageName = "myimage.png";
  const videoName = "myvideo.mp4";

  console.log(`📁 Using uploaded image: ${imageName}`);
  console.log(`📹 Using uploaded video: ${videoName}`);

  const inputs: WanAnimateInputs = {
    positive_prompt: "photorealistic video of blond women wearing navy blue bikini",
    negative_prompt: "blurry, low quality, distorted, noise, grainy, artifacts, watermark",
    video_width: 720,
    video_height: 1280,
    video_length_frames: 128,
    seed: 940412395777954,
    steps: 8,
    cfg_scale: 1.5,
  };

  console.log("\n📐 Video Settings:");
  console.log(`   Resolution: ${inputs.video_width}x${inputs.video_height} (Vertical)`);
  console.log(`   Frames: ${inputs.video_length_frames} (8 seconds @ 16fps)`);
  console.log(`   Skip first: 32 frames (2 seconds) to avoid static image`);
  console.log(`   Steps: ${inputs.steps}, CFG: ${inputs.cfg_scale} (Better Quality, VRAM Optimized)`);
  console.log(`   Positive: ${inputs.positive_prompt}`);
  console.log(`   Negative: ${inputs.negative_prompt}`);
  console.log(`   🎬 Using video as motion reference (face, pose, background)`);
  console.log();

  console.log("📋 Building workflow...");
  const workflow = builder.build(inputs, imageName, videoName);

  try {
    const { id } = await client.runWorkflow(workflow);
    console.log(`⏳ Processing job ${id}...`);

    const result = await client.waitForCompletion(id);

    console.log("\n✅ SUCCESS!");
    console.log("Result:", JSON.stringify(result, null, 2));

    if (result.output) {
      console.log("\nOutput:", result.output);
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

run();
