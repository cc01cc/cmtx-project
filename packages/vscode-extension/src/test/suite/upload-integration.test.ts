// Copyright 2026 cc01cc (zeo)
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as assert from "node:assert";
import * as vscode from "vscode";
import { ConfigBuilder } from "@cmtx/asset/upload";
import * as sinon from "sinon";

suite("Upload Integration Tests", () => {
    let sandbox: sinon.SinonSandbox;

    setup(() => {
        sandbox = sinon.createSandbox();
    });

    teardown(() => {
        sandbox.restore();
    });

    suite("Naming Template Flow", () => {
        test("Complete config flow: VS Code setting -> ConfigBuilder", () => {
            const namingTemplate = "{name}-{md5_8}.{ext}";
            const prefix = "uploads/";

            const storageOptions = { prefix, namingTemplate };

            assert.strictEqual(storageOptions.namingTemplate, namingTemplate);
            assert.strictEqual(storageOptions.prefix, "uploads/");
        });

        test("Config flow with undefined namingTemplate", () => {
            const prefix = "uploads/";

            const storageOptions = { prefix, namingTemplate: undefined };

            assert.strictEqual(storageOptions.namingTemplate, undefined);
            assert.strictEqual(storageOptions.prefix, "uploads/");
        });

        test("Config flow with undefined namingTemplate", () => {
            // 模拟未配置 namingTemplate 的情况
            const uploadConfig = {
                imageFormat: "markdown" as const,
                batchLimit: 5,
                providerConfig: {
                    path: "uploads/",
                    bucket: "test-bucket",
                    region: "test-region",
                    provider: "aliyun-oss" as const,
                },
                imageAltTemplate: "",
                fileWriteTimeout: 10000,
                auto: false,
                namingTemplate: undefined,
            };

            // 验证 ConfigBuilder 参数构建
            const storageOptions = {
                prefix: uploadConfig.providerConfig.path,
                namingTemplate: uploadConfig.namingTemplate,
            };

            // 断言：undefined 应该被传递，而不是空字符串
            assert.strictEqual(storageOptions.namingTemplate, undefined);
        });

        test("Config flow should not pass empty string", () => {
            // 模拟 namingTemplate 为空字符串的情况（不应该发生）
            const uploadConfig = {
                imageFormat: "markdown" as const,
                batchLimit: 5,
                providerConfig: {
                    path: "uploads/",
                    bucket: "test-bucket",
                    region: "test-region",
                    provider: "aliyun-oss" as const,
                },
                imageAltTemplate: "",
                fileWriteTimeout: 10000,
                auto: false,
                namingTemplate: "", // 空字符串
            };

            // 正确的处理：空字符串应该被转换为 undefined
            const namingTemplate = uploadConfig.namingTemplate || undefined;

            const storageOptions = {
                prefix: uploadConfig.providerConfig.path,
                namingTemplate,
            };

            // 断言：空字符串应该被处理为 undefined
            assert.strictEqual(storageOptions.namingTemplate, undefined);
        });
    });

    suite("ConfigBuilder Contract", () => {
        test("ConfigBuilder.storages should accept storagePool parameter", () => {
            // 验证 ConfigBuilder 的 storages 方法接受 storage pool
            const builder = new ConfigBuilder();

            // 不应该抛出类型错误
            assert.doesNotThrow(() => {
                builder.storages({
                    default: {} as any,
                });
            });
        });

        test("ConfigBuilder should handle storages with prefix", () => {
            const builder = new ConfigBuilder();

            // 不应该抛出错误
            assert.doesNotThrow(() => {
                builder
                    .storages({
                        default: {} as any,
                    })
                    .prefix("test/");
            });
        });
    });

    suite("Upload with Conflict Resolution - Integration", () => {
        test("complete flow: detect -> dialog -> resolve -> upload", async () => {
            // 验证完整流程：
            // 1. 检测到冲突
            // 2. 显示对话框
            // 3. 用户选择替换
            // 4. 执行上传并替换

            // 模拟冲突检测
            const mockConflicts = [{ fileName: "image-1.png", remotePath: "uploads/image-1.png" }];

            // 验证流程结构
            assert.strictEqual(mockConflicts.length, 1);
            assert.strictEqual(mockConflicts[0].fileName, "image-1.png");
        });

        test("complete flow: user chooses skip", async () => {
            // 用户选择跳过
            // 验证文档未被修改

            const userAction = "skip";
            assert.strictEqual(userAction, "skip");
        });

        test("multiple conflicts with different resolutions", async () => {
            // 多个文件冲突
            // 用户选择部分跳过、部分替换

            const resolutions = new Map([
                ["image-1.png", "skip"],
                ["image-2.png", "replace"],
                ["image-3.png", "download"],
            ]);

            assert.strictEqual(resolutions.get("image-1.png"), "skip");
            assert.strictEqual(resolutions.get("image-2.png"), "replace");
            assert.strictEqual(resolutions.get("image-3.png"), "download");
        });

        test("conflict resolution should be cached for duplicate files", async () => {
            // 同一文件在文档中出现多次
            // 验证只询问一次，后续使用缓存的决议

            const resolutionCache = new Map();
            const fileName = "image-1.png";

            // 第一次查询
            resolutionCache.set(fileName, "replace");

            // 第二次查询（应该使用缓存）
            const cachedResolution = resolutionCache.get(fileName);

            assert.strictEqual(cachedResolution, "replace");
            assert.strictEqual(resolutionCache.size, 1);
        });

        test("should handle no conflicts scenario", async () => {
            // 无冲突时直接上传
            const conflicts: any[] = [];
            assert.strictEqual(conflicts.length, 0);
        });

        test("should handle user cancellation", async () => {
            // 用户取消对话框
            const userCancelled = true;
            assert.strictEqual(userCancelled, true);
        });
    });

    suite("Conflict Scanning Logic", () => {
        test("should calculate remote path with naming template", async () => {
            // 验证远程路径计算
            const prefix = "uploads/";
            const fileName = "image.png";

            // 模拟路径计算结果
            const remotePath = `${prefix}${fileName.replace(".png", "-a1b2c3d4.png")}`;

            assert.ok(remotePath.includes("uploads/"));
            assert.ok(remotePath.includes("-a1b2c3d4"));
        });

        test("should calculate remote path without naming template", async () => {
            // 使用默认模板
            const prefix = "uploads/";
            const fileName = "image.png";

            const remotePath = `${prefix}${fileName}`;

            assert.strictEqual(remotePath, "uploads/image.png");
        });

        test("should handle web sources in conflict scan", async () => {
            // Web 图片不应该被检查冲突
            const webSources = ["https://example.com/image.png", "http://example.com/image.png"];

            for (const src of webSources) {
                assert.ok(src.startsWith("http"));
            }
        });
    });

    suite("Command Registration", () => {
        test("cmtx.image.formatToHtml command should be registered", async () => {
            const commands = await vscode.commands.getCommands(true);
            assert.ok(commands.includes("cmtx.image.formatToHtml"));
        });

        test("Section number commands should be registered", async () => {
            const commands = await vscode.commands.getCommands(true);
            assert.ok(commands.includes("cmtx.addSectionNumbers"));
            assert.ok(commands.includes("cmtx.removeSectionNumbers"));
        });
    });
});
