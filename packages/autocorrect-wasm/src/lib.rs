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

extern crate wasm_bindgen;
use wasm_bindgen::prelude::*;

pub mod config;
pub mod ignorer;

/// Automatically add spaces between Chinese and English words.
///
/// This method only work for plain text.
///
/// # Example
///
/// ```
/// extern crate autocorrect;
///
/// println!("{}", autocorrect::format("学习如何用 Rust 构建 Application"));
/// // => "学习如何用 Rust 构建 Application"
///
/// println!("{}", autocorrect::format("于 3 月 10 日开始"));
/// // => "于 3 月 10 日开始"
///
/// println!("{}", autocorrect::format("既に、世界中の数百という企業が Rust を採用し、高速で低リソースのクロスプラットフォームソリューションを実現しています。"));
/// // => "既に、世界中の数百という企業が Rust を採用し、高速で低リソースのクロスプラットフォームソリューションを実現しています。"
/// ```
#[wasm_bindgen]
pub fn format(text: &str) -> String {
    autocorrect::format(text)
}

/// Format content with filetype, and return a json result.
#[wasm_bindgen(js_name = "formatFor")]
pub fn format_for(raw: &str, filename_or_ext: &str) -> wasm_bindgen::JsValue {
    let result = autocorrect::format_for(raw, filename_or_ext);
    #[allow(deprecated)]
    wasm_bindgen::JsValue::from_serde(&result).unwrap()
}

/// Lint content with filetype, and return a json result.
#[wasm_bindgen(js_name = "lintFor")]
pub fn lint_for(raw: &str, filename_or_ext: &str) -> wasm_bindgen::JsValue {
    let result = autocorrect::lint_for(raw, filename_or_ext);
    #[allow(deprecated)]
    wasm_bindgen::JsValue::from_serde(&result).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;

    // autocorrect: false

    #[test]
    fn test_format() {
        assert_eq!(
            "学习如何用 Rust 构建 Application",
            format("学习如何用Rust构建Application")
        );
    }

    #[test]
    fn test_format_emoji() {
        let result = autocorrect::format("Hello😊World");
        assert!(result.contains("Hello"));
        assert!(result.contains("World"));
        assert!(result.contains("😊"));
    }

    #[test]
    fn test_format_numbers_only() {
        let result = autocorrect::format("12345");
        assert_eq!(result, "12345");
    }

    #[test]
    fn test_format_for_markdown() {
        let result = autocorrect::format_for("学习如何用Rust构建Application", "markdown");
        assert!(result.out.contains("Rust"));
        assert!(result.out.contains("Application"));
        assert!(result.error.is_empty());
    }

    #[test]
    fn test_format_for_plain_text() {
        let result = autocorrect::format_for("Hello World", "txt");
        assert_eq!(result.out, "Hello World");
    }

    #[test]
    fn test_format_for_empty() {
        let result = autocorrect::format_for("", "markdown");
        assert_eq!(result.out, "");
    }

    #[test]
    fn test_format_for_markdown_heading() {
        let result = autocorrect::format_for("# Hello World", "markdown");
        assert_eq!(result.out, "# Hello World");
    }

    #[test]
    fn test_format_for_japanese() {
        let result = autocorrect::format_for("既にRustを採用し", "markdown");
        assert!(result.out.contains("Rust"));
    }

    #[test]
    fn test_lint_for_mixed_content() {
        let result = autocorrect::lint_for("学习如何用Rust构建Application", "markdown");
        assert!(!result.lines.is_empty());
        assert!(result.error.is_empty());
        for line in &result.lines {
            assert!(line.line > 0);
            assert!(!line.old.is_empty());
            assert!(!line.new.is_empty());
        }
    }

    #[test]
    fn test_lint_for_clean_content() {
        let result = autocorrect::lint_for("纯中文文本", "markdown");
        assert!(result.lines.is_empty());
        assert!(result.error.is_empty());
    }

    #[test]
    fn test_lint_for_empty() {
        let result = autocorrect::lint_for("", "markdown");
        assert!(result.lines.is_empty());
        assert!(result.error.is_empty());
    }
}
