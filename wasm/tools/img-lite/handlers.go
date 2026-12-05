package main

import "fee-toolkits/wasm/pkg/bridge"

func handlers() map[string]bridge.DHandler {
	return map[string]bridge.DHandler{
		"exif-view":     exifView,
		"exif-strip":    exifStrip,
		"dpi-inspect":   dpiInspect,
		"dpi-set":       dpiSet,
		"image-base64":  imageToBase64,
		"base64-image":  base64ToImage,
		"color-palette": colorPalette,
		"ascii-art":     asciiArt,
	}
}
