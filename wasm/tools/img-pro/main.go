package main

import "fee-toolkits/wasm/pkg/bridge"

func main() {
	bridge.RegisterDispatcher("__imgProExec", handlers())
	bridge.Wait()
}
