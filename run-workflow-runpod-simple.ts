import * as https from "https";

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

// Main - Test simple workflow
async function run() {
  console.log("🚀 Testing RunPod API with simple prompt...");

  const apiKey = process.env.RUNPOD_API_KEY;
  if (!apiKey) {
    console.error("Error: RUNPOD_API_KEY environment variable not set.");
    process.exit(1);
  }
  const endpointId = "ns0kzuko048dbt";

  const client = new RunPodApiClient(apiKey, endpointId);

  // Simple test workflow - just text-to-image
  const simpleWorkflow = {
    "3": {
      "inputs": {
        "seed": 123456,
        "steps": 20,
        "cfg": 7,
        "sampler_name": "euler",
        "scheduler": "normal",
        "denoise": 1,
        "model": ["4", 0],
        "positive": ["6", 0],
        "negative": ["7", 0],
        "latent_image": ["5", 0]
      },
      "class_type": "KSampler"
    },
    "4": {
      "inputs": {
        "ckpt_name": "sd_xl_base_1.0.safetensors"
      },
      "class_type": "CheckpointLoaderSimple"
    },
    "5": {
      "inputs": {
        "width": 512,
        "height": 512,
        "batch_size": 1
      },
      "class_type": "EmptyLatentImage"
    },
    "6": {
      "inputs": {
        "text": "beautiful blonde woman in navy blue bikini, photorealistic, high quality",
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    "7": {
      "inputs": {
        "text": "blurry, low quality, distorted",
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    "8": {
      "inputs": {
        "samples": ["3", 0],
        "vae": ["4", 2]
      },
      "class_type": "VAEDecode"
    },
    "9": {
      "inputs": {
        "filename_prefix": "ComfyUI",
        "images": ["8", 0]
      },
      "class_type": "SaveImage"
    }
  };

  console.log("📋 Testing with simple text-to-image workflow...");

  try {
    const { id } = await client.runWorkflow(simpleWorkflow);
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
