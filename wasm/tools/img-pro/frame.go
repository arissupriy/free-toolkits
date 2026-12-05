package main

import "fee-toolkits/wasm/pkg/bridge"

// splitFramed memecah payload ter-frame menjadi bagian-bagiannya.
func splitFramed(input []byte) [][]byte { return bridge.SplitPayloads(input) }
