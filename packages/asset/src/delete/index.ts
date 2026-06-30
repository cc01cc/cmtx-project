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

/**
 * Delete 模块导出
 *
 * @module delete
 * @description
 * 提供图片删除功能，包括引用检查、文件删除，以及从 Markdown 文件中移除图片引用。
 *
 * @example
 * ```typescript
 * import { DeleteService } from '@cmtx/asset/delete';
 *
 * const service = new DeleteService({
 *     baseDirectory: '/path/to/workspace',
 *     options: {
 *         strategy: 'trash',
 *         removeFromMarkdown: true,
 *     }
 * });
 *
 * const target = await service.scanReferences('./images/test.png');
 * const result = await service.delete(target);
 * ```
 */

export { DeleteService } from "./delete-service.js";
