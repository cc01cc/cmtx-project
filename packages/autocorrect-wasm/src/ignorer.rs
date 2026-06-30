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

#[wasm_bindgen]
pub struct Ignorer {
    ignorer: autocorrect::ignorer::Ignorer,
}

#[wasm_bindgen]
impl Ignorer {
    #[wasm_bindgen(constructor)]
    pub fn new(work_dir: &str) -> Ignorer {
        let ignorer = autocorrect::ignorer::Ignorer::new(work_dir);

        Ignorer { ignorer }
    }

    #[wasm_bindgen(js_name = "isIgnored")]
    pub fn is_ignored(&self, path: &str) -> bool {
        self.ignorer.is_ignored(path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cmtx_root() -> String {
        // cargo test current_dir is the package root (packages/autocorrect-wasm)
        let current_dir = std::env::current_dir().unwrap();
        // Go up: packages/autocorrect-wasm → packages/ → cmtx root
        current_dir
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .to_str()
            .unwrap()
            .to_string()
    }

    fn package_dir() -> String {
        let current_dir = std::env::current_dir().unwrap();
        current_dir.to_str().unwrap().to_string()
    }

    #[test]
    fn test_is_ignored_node_modules() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        assert!(ignorer.is_ignored("node_modules/foo/bar.js"));
    }

    #[test]
    fn test_is_ignored_target_dir() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        assert!(ignorer.is_ignored("target/debug/build"));
    }

    #[test]
    fn test_is_ignored_pkg_dir() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        assert!(ignorer.is_ignored("packages/autocorrect-wasm/pkg/foo.wasm"));
    }

    #[test]
    fn test_is_ignored_dist_dir() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        assert!(ignorer.is_ignored("dist/bundle.js"));
    }

    #[test]
    fn test_is_ignored_empty_path() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        let result = ignorer.is_ignored("");
        assert!(!result);
    }

    #[test]
    fn test_is_ignored_plain_source() {
        let work_dir = cmtx_root();
        let ignorer = Ignorer::new(&work_dir);
        // Source files not in ignored dirs should not be ignored
        let result = ignorer.is_ignored("packages/autocorrect-wasm/Cargo.toml");
        assert!(!result);
    }

    #[test]
    fn test_is_ignored_no_gitignore_in_subdir() {
        let work_dir = package_dir();
        let ignorer = Ignorer::new(&work_dir);
        // Package dir has no .gitignore → nothing matched
        let result = ignorer.is_ignored("Cargo.toml");
        assert!(!result);
    }
}
