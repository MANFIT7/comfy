import { WanAnimateClient } from "./wan-animate-client";
import * as fs from "fs";

async function run() {
  const client = new WanAnimateClient("https://zqyh42lvmsz2qy-8188.proxy.runpod.net");
  
  try {
    console.log("🚀 Starting video generation...");
    
    // Baca file dari local folder
    const imageBuffer = fs.readFileSync("./myimage.png");
    const videoBuffer = fs.readFileSync("./myvideo.mp4");
    
    const inputs = {
      reference_image: new File([imageBuffer], "myimage.png"),
      reference_video: new File([videoBuffer], "myvideo.mp4"),
      positive_prompt: "Sydney01, Realistic skin texture, cinematic lighting",
      video_width: 832,
      video_height: 480,
      video_length_frames: 77,
      enable_character_lora: true,
      character_lora_strength: 0.89,
      seed: 123456789,
    };
    
    console.log("📤 Uploading and generating...");
    const videoUrl = await client.generate(inputs);
    
    console.log("✅ SUCCESS! Video URL:", videoUrl);
    
  } catch (error) {
    console.error("❌ ERROR:", error);
  }
}

run();