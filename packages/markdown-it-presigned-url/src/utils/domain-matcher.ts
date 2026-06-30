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

import type { Logger } from "../types.js";

/**
 * Domain matcher for URL validation
 * @public
 */
export class DomainMatcher {
    private domains: Set<string>;
    private logger?: Logger;

    constructor(domains: string[], logger?: Logger) {
        this.domains = new Set(domains);
        this.logger = logger;
        this.logger?.info(`初始化域名匹配器，配置的域名：${Array.from(this.domains).join(", ")}`);
    }

    matches(url: string): boolean {
        try {
            const parsedUrl = new URL(url);
            const hostname = parsedUrl.hostname;
            const matched = this.domains.has(hostname);
            this.logger?.debug(
                `匹配检查: URL=${url}, hostname=${hostname}, 配置域名=${Array.from(this.domains).join(", ")}, 匹配结果=${matched}`,
            );
            return matched;
        } catch (e) {
            this.logger?.warn(`URL 解析失败: ${url}, 错误: ${String(e)}`);
            return false;
        }
    }

    getDomains(): string[] {
        return Array.from(this.domains);
    }
}
