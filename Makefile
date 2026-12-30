.PHONY: build test serve
build:
	cd engine && blood build --release --target wasm32-unknown-unknown --emit cdylib -o ../web/engine.wasm

test: build
	cd engine && blood check && blood lint && blood test
	node test.mjs

serve:
	python3 -m http.server 8765 --bind 127.0.0.1 --directory web
