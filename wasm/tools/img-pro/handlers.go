package main

import "fee-toolkits/wasm/pkg/bridge"

func handlers() map[string]bridge.DHandler {
	return map[string]bridge.DHandler{
		"image-resize":   resizeImage,
		"zip-create":     zipCreate,
		"png-quantize":   quantizePNG,
		"image-filters":  imageFilters,
		"bmp-convert":    bmpConvert,
		"png-to-ico":     pngToICO,
		"ico-to-png":     icoToPNG,
		"favicon-pack":   faviconPack,
	}
}
