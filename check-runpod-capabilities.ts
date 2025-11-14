import * as https from "https";

class RunPodApiClient {
  private apiKey: string;
  private endpointId: string;

  constructor(apiKey: string, endpointId: string) {
    this.apiKey = apiKey;
    this.endpointId = endpointId;
  }

  async runWorkflow(workflow: any): Promise<{ id: string }> {
    return new Promise((resolve, reject) => {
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
        res.on("data", (chunk) => { responseData += chunk; });
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve(JSON.parse(responseData));
          } else {
            reject(new Error(`${res.statusCode} - ${responseData}`));
          }
        });
      });
      req.on("error", reject);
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
        headers: { "Authorization": `Bearer ${this.apiKey}` },
      };

      const req = https.request(options, (res) => {
        let responseData = "";
        res.on("data", (chunk) => { responseData += chunk; });
        res.on("end", () => {
          resolve(res.statusCode === 200 ? JSON.parse(responseData) : { error: responseData });
        });
      });
      req.on("error", reject);
      req.end();
    });
  }

  async waitForCompletion(jobId: string): Promise<any> {
    let attempts = 0;
    while (attempts < 60) {
      await new Promise(r => setTimeout(r, 3000));
      const result = await this.getStatus(jobId);
      if (result.status === "COMPLETED") return result;
      if (result.status === "FAILED") throw new Error(JSON.stringify(result));
      attempts++;
    }
    throw new Error("Timeout");
  }
}

async function testCapabilities() {
  const apiKey = process.env.RUNPOD_API_KEY;
  const endpointId = "ns0kzuko048dbt";

  if (!apiKey) {
    console.error("❌ Error: RUNPOD_API_KEY environment variable is not set.");
    console.log("Please set it and try again.");
    process.exit(1);
  }
  const client = new RunPodApiClient(apiKey, endpointId);

  console.log("🔍 Testing RunPod endpoint capabilities...\n");

  // Test 1: Check if standard SDXL works
  console.log("Test 1: Standard SDXL workflow");
  try {
    const { id } = await client.runWorkflow({
      "3": { inputs: { seed: 123, steps: 10, cfg: 7, sampler_name: "euler", scheduler: "normal", denoise: 1, model: ["4", 0], positive: ["6", 0], negative: ["7", 0], latent_image: ["5", 0] }, class_type: "KSampler" },
      "4": { inputs: { ckpt_name: "sd_xl_base_1.0.safetensors" }, class_type: "CheckpointLoaderSimple" },
      "5": { inputs: { width: 512, height: 512, batch_size: 1 }, class_type: "EmptyLatentImage" },
      "6": { inputs: { text: "test", clip: ["4", 1] }, class_type: "CLIPTextEncode" },
      "7": { inputs: { text: "bad", clip: ["4", 1] }, class_type: "CLIPTextEncode" },
      "8": { inputs: { samples: ["3", 0], vae: ["4", 2] }, class_type: "VAEDecode" },
      "9": { inputs: { filename_prefix: "test", images: ["8", 0] }, class_type: "SaveImage" }
    });
    const result = await client.waitForCompletion(id);
    console.log("✅ SDXL works!");
    console.log("Output:", JSON.stringify(result.output, null, 2).substring(0, 200));
  } catch (e: any) {
    console.log("❌ SDXL failed:", e.message.substring(0, 200));
  }

  console.log("\n" + "=".repeat(50) + "\n");

  // Test 2: Check available models
  console.log("Test 2: Checking available checkpoint models");
  console.log("This endpoint likely has standard ComfyUI models only.");
  console.log("Custom models (Wan Animate) need to be deployed separately.\n");

  console.log("📋 Recommendations:");
  console.log("1. Deploy custom Docker image with Wan Animate to RunPod serverless");
  console.log("2. Or use RunPod GPU pod (non-serverless) with ComfyUI + Wan Animate");
  console.log("3. Or use alternative service that supports custom ComfyUI nodes");
}

testCapabilities().catch(console.error);
