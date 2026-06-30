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

#[wasm_bindgen(js_name = "loadConfig")]
pub fn load(config_str: &str) -> Result<JsValue, wasm_bindgen::JsError> {
    match autocorrect::config::load(config_str) {
        Ok(config) => {
            let val = serde_json::to_value(config).unwrap();
            #[allow(deprecated)]
            let js_value = wasm_bindgen::JsValue::from_serde(&val).unwrap();
            Ok(js_value)
        }
        Err(e) => Err(JsError::new(&format!("{e}"))),
    }
}

#[cfg(test)]
mod tests {
    use autocorrect::config::Config;

    #[test]
    fn test_parse_json_empty_object() {
        let config = Config::from_str("{}").unwrap();
        assert!(config.rules.is_empty());
    }

    #[test]
    fn test_parse_json_with_rules() {
        let config = Config::from_str(
            r#"{"rules":{"space_between_chinese_and_latin":true,"space_between_chinese_and_number":false}}"#,
        )
        .unwrap();
        assert!(config.rules.contains_key("space_between_chinese_and_latin"));
    }

    #[test]
    fn test_parse_config_with_file_types() {
        let config =
            Config::from_str(r#"{"fileTypes": {"md": "markdown", "rs": "rust"}}"#).unwrap();
        assert_eq!(config.file_types.get("md").unwrap(), "markdown");
        assert_eq!(config.file_types.get("rs").unwrap(), "rust");
    }

    #[test]
    fn test_parse_empty_string() {
        let result = Config::from_str("");
        assert!(result.is_ok());
    }

    #[test]
    fn test_parse_yaml_config() {
        let config = Config::from_str("rules:\n  foo: error\n").unwrap();
        assert!(config.rules.contains_key("foo"));
    }
}
