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

// API Client
class ComfyUIApiClient {
  private hostname: string;
  private port: number;

  constructor(baseUrl: string) {
    const url = new URL(baseUrl);
    this.hostname = url.hostname;
    this.port = parseInt(url.port) || 443;
  }

  async queueWorkflow(workflow: any): Promise<{ prompt_id: string }> {
    return new Promise((resolve, reject) => {
      console.log("📤 Sending workflow to queue...");

      const data = JSON.stringify({
        prompt: workflow,
        client_id: "test-client",
      });

      const options = {
        hostname: this.hostname,
        port: this.port,
        path: "/prompt",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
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
            console.log(`📋 Queued: ${result.prompt_id}`);
            resolve(result);
          } else {
            reject(new Error(`Queue failed: ${res.statusCode} - ${responseData}`));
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

  async waitForCompletion(promptId: string): Promise<any> {
    let lastStatus = "";
    console.log("⏳ Waiting 5 seconds for job to initialize...");
    await new Promise((r) => setTimeout(r, 5000));

    let attempts = 0;
    const maxAttempts = 200;

    while (attempts < maxAttempts) {
      try {
        const response = await fetch(`https://${this.hostname}:${this.port}/history/${promptId}`);
        const history = await response.json();
        const job = history[promptId];

        if (!job) {
          console.log("⏳ Job not in history yet, waiting...");
          await new Promise((r) => setTimeout(r, 5000));
          attempts++;
          continue;
        }

        const status = job.status?.status_str || "unknown";
        if (status !== lastStatus) {
          console.log(`⏳ Status: ${status}`);
          lastStatus = status;
        }

        if (job.status?.completed) {
          console.log("✅ Job completed!");
          return job;
        }
        if (status === "error") {
          console.log("❌ Job error - checking messages...");
          if (job.status?.messages) {
            const errorMsg = job.status.messages.find((m: any) => m[0] === "execution_error");
            if (errorMsg) {
              console.log("Error details:", JSON.stringify(errorMsg[1], null, 2).substring(0, 1000));
            }
          }
          throw new Error("❌ Job failed");
        }

        await new Promise((r) => setTimeout(r, 3000));
        attempts++;
      } catch (error) {
        console.log("⏳ Error checking status, retrying...");
        await new Promise((r) => setTimeout(r, 5000));
        attempts++;
      }
    }

    throw new Error("Timeout waiting for job completion");
  }

  getOutputUrl(filename: string): string {
    return `https://${this.hostname}:${this.port}/view?filename=${encodeURIComponent(filename)}&type=output`;
  }
}

// Workflow Builder - Dengan video reference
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
          frame_load_cap: (inputs.video_length_frames || 144) + 24,
          skip_first_frames: 24,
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
          length: inputs.video_length_frames || 144,
          batch_size: 1,
          flicker_scale: 4097,
          video_frame_offset: 0,
          continue_motion_max_frames: inputs.video_length_frames || 144,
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
          steps: inputs.steps || 6,
          cfg: inputs.cfg_scale || 1.2,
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
  console.log("🚀 Starting Wan Animate Video Generation with Motion Reference...");

  const client = new ComfyUIApiClient("https://zqyh42lvmsz2qy-8188.proxy.runpod.net");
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
    video_length_frames: 144,
    seed: 940412395777954,
    steps: 6,
    cfg_scale: 1.2,
  };

  console.log("\n📐 Video Settings:");
  console.log(`   Resolution: ${inputs.video_width}x${inputs.video_height} (Vertical)`);
  console.log(`   Frames: ${inputs.video_length_frames} (9 seconds @ 16fps)`);
  console.log(`   Skip first: 24 frames (1.5 seconds) to avoid static image`);
  console.log(`   Steps: ${inputs.steps}, CFG: ${inputs.cfg_scale} (Balanced Quality/Speed)`);
  console.log(`   Positive: ${inputs.positive_prompt}`);
  console.log(`   Negative: ${inputs.negative_prompt}`);
  console.log(`   🎬 Using video as motion reference (face, pose, background)`);
  console.log();

  console.log("📋 Building workflow...");
  const workflow = builder.build(inputs, imageName, videoName);

  try {
    const { prompt_id } = await client.queueWorkflow(workflow);
    console.log(`⏳ Processing job ${prompt_id}...`);
    console.log(`📊 Monitor at: https://zqyh42lvmsz2qy-8188.proxy.runpod.net/`);

    const result = await client.waitForCompletion(prompt_id);

    const outputNode = result.outputs["462"];
    if (outputNode?.video?.[0]?.filename) {
      const videoUrl = client.getOutputUrl(outputNode.video[0].filename);
      console.log("\n✅ SUCCESS! Download your video:");
      console.log(videoUrl);
    } else if (outputNode?.gifs?.[0]?.filename) {
      const videoUrl = client.getOutputUrl(outputNode.gifs[0].filename);
      console.log("\n✅ SUCCESS! Download your video:");
      console.log(videoUrl);
    } else {
      console.log("❌ No video output found in result");
      console.log("Output node:", JSON.stringify(outputNode, null, 2));
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

run();
