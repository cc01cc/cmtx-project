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

import type MarkdownIt from "markdown-it";
import type { Logger } from "@cmtx/core";

export type { Logger };

export interface PresignedUrlPluginOptions {
    domains: string[];
    imageFormat: "markdown" | "html" | "all";
    logger?: Logger;
    getSignedUrl: (src: string) => string | null;
    requestSignedUrl?: (src: string) => Promise<string>;
    onSignedUrlReady?: () => void;
    /**
     * Runtime toggle for the plugin.
     * When `false` or a getter returning `false`, all handler methods skip
     * presigned URL processing and fall through to default rendering.
     * When `undefined` or `true`, normal processing applies.
     */
    enabled?: boolean | (() => boolean);
}

export type PresignedUrlPlugin = (md: MarkdownIt, options: PresignedUrlPluginOptions) => void;

export type MarkdownToken = ReturnType<MarkdownIt["parse"]>[number];
export type MarkdownTokens = MarkdownToken[];
export type MarkdownOptions = MarkdownIt["options"];
export type MarkdownRenderer = MarkdownIt["renderer"];
export type MarkdownRenderRule = (
    tokens: MarkdownTokens,
    idx: number,
    options: MarkdownOptions,
    env: unknown,
    self: MarkdownRenderer,
) => string;

export interface InlineStateLike {
    src: string;
    pos: number;
    posMax: number;
    push(type: string, tag: string, nesting: MarkdownToken["nesting"]): MarkdownToken;
}
