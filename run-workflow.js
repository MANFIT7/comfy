"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var fs = require("fs");
// FIX: Import FormData dengan benar (tanpa *)
var form_data_1 = require("form-data");
// API Client
var ComfyUIApiClient = /** @class */ (function () {
    function ComfyUIApiClient(baseUrl) {
        this.baseUrl = baseUrl;
    }
    ComfyUIApiClient.prototype.uploadFile = function (fileBuffer, filename) {
        return __awaiter(this, void 0, void 0, function () {
            var form, controller, timeoutId, response, result, error_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        form = new form_data_1.default();
                        form.append("image", fileBuffer, {
                            filename: filename,
                            contentType: "application/octet-stream",
                        });
                        console.log("\uD83D\uDCE4 Uploading ".concat(filename, " to ").concat(this.baseUrl, "/upload..."));
                        controller = new AbortController();
                        timeoutId = setTimeout(function () { return controller.abort(); }, 30000);
                        _a.label = 1;
                    case 1:
                        _a.trys.push([1, 4, , 5]);
                        return [4 /*yield*/, fetch("".concat(this.baseUrl, "/upload"), {
                                method: "POST",
                                headers: form.getHeaders(),
                                body: form,
                                signal: controller.signal,
                            })];
                    case 2:
                        response = _a.sent();
                        clearTimeout(timeoutId);
                        if (!response.ok) {
                            throw new Error("Upload failed: ".concat(response.status, " - ").concat(response.statusText));
                        }
                        return [4 /*yield*/, response.json()];
                    case 3:
                        result = _a.sent();
                        console.log("\u2705 Uploaded: ".concat(result.name));
                        return [2 /*return*/, result.name];
                    case 4:
                        error_1 = _a.sent();
                        clearTimeout(timeoutId);
                        throw error_1;
                    case 5: return [2 /*return*/];
                }
            });
        });
    };
    ComfyUIApiClient.prototype.queueWorkflow = function (workflow) {
        return __awaiter(this, void 0, void 0, function () {
            var response, errorText, result;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        console.log("📤 Sending workflow to queue...");
                        console.log("📋 Workflow structure:", JSON.stringify(workflow, null, 2).substring(0, 500) + "...");
                        return [4 /*yield*/, fetch("".concat(this.baseUrl, "/prompt"), {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    prompt: workflow,
                                    client_id: "test-client",
                                }),
                            })];
                    case 1:
                        response = _a.sent();
                        if (!!response.ok) return [3 /*break*/, 3];
                        return [4 /*yield*/, response.text()];
                    case 2:
                        errorText = _a.sent();
                        throw new Error("Queue failed: ".concat(response.status, " - ").concat(response.statusText, ". Response: ").concat(errorText));
                    case 3: return [4 /*yield*/, response.json()];
                    case 4:
                        result = _a.sent();
                        console.log("\uD83D\uDCCB Queued: ".concat(result.prompt_id));
                        return [2 /*return*/, result];
                }
            });
        });
    };
    ComfyUIApiClient.prototype.waitForCompletion = function (promptId) {
        return __awaiter(this, void 0, void 0, function () {
            var lastStatus, response, history_1, job, status_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        lastStatus = "";
                        _a.label = 1;
                    case 1:
                        if (!true) return [3 /*break*/, 5];
                        return [4 /*yield*/, fetch("".concat(this.baseUrl, "/history/").concat(promptId))];
                    case 2:
                        response = _a.sent();
                        return [4 /*yield*/, response.json()];
                    case 3:
                        history_1 = _a.sent();
                        job = history_1[promptId];
                        if (!job)
                            throw new Error("Job not found");
                        status_1 = job.status.status_str;
                        if (status_1 !== lastStatus) {
                            console.log("\u23F3 Status: ".concat(status_1));
                            lastStatus = status_1;
                        }
                        if (job.status.completed) {
                            console.log("✅ Job completed!");
                            return [2 /*return*/, job];
                        }
                        if (status_1 === "error") {
                            throw new Error("❌ Job failed");
                        }
                        return [4 /*yield*/, new Promise(function (r) { return setTimeout(r, 3000); })];
                    case 4:
                        _a.sent();
                        return [3 /*break*/, 1];
                    case 5: return [2 /*return*/];
                }
            });
        });
    };
    ComfyUIApiClient.prototype.getOutputUrl = function (filename) {
        return "".concat(this.baseUrl, "/view?filename=").concat(encodeURIComponent(filename), "&type=output");
    };
    return ComfyUIApiClient;
}());
// Workflow Builder - Mengikuti struktur NewComfyUiWorkflow.json
var WanAnimateWorkflowBuilder = /** @class */ (function () {
    function WanAnimateWorkflowBuilder() {
    }
    WanAnimateWorkflowBuilder.prototype.build = function (inputs, imageName, videoName) {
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
                    frame_load_cap: inputs.video_length_frames || 77,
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
                    width: inputs.video_width || 832,
                    height: inputs.video_height || 480,
                    length: inputs.video_length_frames || 77,
                    batch_size: 1,
                    flicker_scale: 4097,
                    video_frame_offset: 0,
                    continue_motion_max_frames: inputs.video_length_frames || 77,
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
    };
    return WanAnimateWorkflowBuilder;
}());
// Main Test
function run() {
    return __awaiter(this, void 0, void 0, function () {
        var client, builder, imageName, videoName, inputs, workflow, prompt_id, result, outputNode, videoUrl;
        var _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    console.log("🚀 Starting Wan Animate Video Generation...");
                    client = new ComfyUIApiClient("https://zqyh42lvmsz2qy-8188.proxy.runpod.net");
                    builder = new WanAnimateWorkflowBuilder();
                    console.log("📂 Using pre-uploaded files...");
                    imageName = "myimage.png";
                    videoName = "myvideo.mp4";
                    console.log("\uD83D\uDCC1 Using image: ".concat(imageName));
                    console.log("\uD83D\uDCF9 Using video: ".concat(videoName));
                    inputs = {
                        reference_image: fs.readFileSync("./myimage.png"),
                        reference_video: fs.readFileSync("./myvideo.mp4"),
                        positive_prompt: "photorealistic video of blond women wearing navy blue bikini",
                        video_width: 1080,
                        video_height: 1920,
                        video_length_frames: 176,
                        seed: 123456789,
                        steps: 20,
                    };
                    workflow = builder.build(inputs, imageName, videoName);
                    console.log("📋 Queuing workflow...");
                    return [4 /*yield*/, client.queueWorkflow(workflow)];
                case 1:
                    prompt_id = (_c.sent()).prompt_id;
                    console.log("\u23F3 Processing... ".concat(prompt_id));
                    return [4 /*yield*/, client.waitForCompletion(prompt_id)];
                case 2:
                    result = _c.sent();
                    outputNode = result.outputs["462"];
                    if ((_b = (_a = outputNode === null || outputNode === void 0 ? void 0 : outputNode.video) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.filename) {
                        videoUrl = client.getOutputUrl(outputNode.video[0].filename);
                        console.log("✅ SUCCESS! Download:", videoUrl);
                    }
                    else if ((_e = (_d = outputNode === null || outputNode === void 0 ? void 0 : outputNode.gifs) === null || _d === void 0 ? void 0 : _d[0]) === null || _e === void 0 ? void 0 : _e.filename) {
                        videoUrl = client.getOutputUrl(outputNode.gifs[0].filename);
                        console.log("✅ SUCCESS! Download:", videoUrl);
                    }
                    else if (outputNode && outputNode.gifs && outputNode.gifs.length > 0) {
                        videoUrl = client.getOutputUrl(outputNode.gifs[0].filename);
                        console.log("✅ SUCCESS! Download:", videoUrl);
                    }
                    else if (outputNode && outputNode.video && outputNode.video.length > 0) {
                        videoUrl = client.getOutputUrl(outputNode.video[0].filename);
                        console.log("✅ SUCCESS! Download:", videoUrl);
                    }
                    else {
                        console.log("❌ No video output. Result:", JSON.stringify(result, null, 2));
                    }
                    return [2 /*return*/];
            }
        });
    });
}
run().catch(console.error);
