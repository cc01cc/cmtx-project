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

export const DEFAULT_CONFIG_TEMPLATE = `# yaml-language-server: $schema=./config.schema.json
# CMTX Configuration
# See docs/CFG-001-configuration-reference.md for full reference

version: v2

# storages 是存储池；每个 key 是 storage ID。
# default 只是默认 ID，不是 Provider。规则中的 useStorage 用来选择其中一个 ID。
# adapter 才是实际存储类型：aliyun-oss | tencent-cos。
storages:
  default:
    adapter: aliyun-oss
    config:
      region: oss-cn-hangzhou
      bucket: "\${CMTX_ALIYUN_BUCKET}"
      accessKeyId: "\${CMTX_ALIYUN_ACCESS_KEY_ID}"
      accessKeySecret: "\${CMTX_ALIYUN_ACCESS_KEY_SECRET}"
  # 第二个 Provider 请新增 storage ID，不要写进 default：
  # tencent-cos:
  #   adapter: tencent-cos
  #   config:
  #     region: ap-guangzhou
  #     bucket: "\${CMTX_TENCENT_BUCKET}"
  #     secretId: "\${CMTX_TENCENT_SECRET_ID}"
  #     secretKey: "\${CMTX_TENCENT_SECRET_KEY}"

presignedUrls:
  expire: 600
  maxRetryCount: 3
  imageFormat: all
  domains:
    - domain: example.com
      useStorage: default

ai:
  # models:
  #   deepseek-v4-flash:
  #     provider: deepseek
  #     model: deepseek-v4-flash
  #     apiKey: "\${CMTX_DEEPSEEK_API_KEY}"
  #   qwen3-flash:
  #     provider: alibaba
  #     model: qwen3-flash
  #     apiKey: "\${CMTX_QWEN_API_KEY}"
  # defaultModel: deepseek-v4-flash

rules:
  upload-images:
    namingTemplate: "{name}.{ext}"
    conflictStrategy: skip
    useStorage: default     # 选择一个上传目标；改为 tencent-cos 即切换到第二个 Provider
    prefix: ""
    # domain: cdn.example.com  # 可选，上传后 URL 替换为此域名
  download-images:
    useStorage: default
    # domains:  # 可选：多源映射
    #   - domain: example.com
    #     useStorage: default
  transfer-images:
    targetStorage:
      useStorage: default     # 目标存储
      # domain: cdn.example.com  # 可选，转移后 URL 域名替换
    sourceStorages:           # 可选，多源存储
      # - domain: old-cdn.example.com
      #   useStorage: source-1
    namingTemplate: "{name}.{ext}"
    prefix: ""
    deleteSource: false       # true=移动，false=复制
    concurrency: 5
`;

export function generateDefaultConfig(): string {
    return DEFAULT_CONFIG_TEMPLATE;
}
