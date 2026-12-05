package pdfbridge

import "encoding/binary"

// FrameOutputs membingkai banyak output menjadi satu buffer:
// rangkaian [uint32 LE panjang][bytes] — cermin format framing payload
// image-pipeline yang dipakai sisi TypeScript.
func FrameOutputs(parts [][]byte) []byte {
	total := 0
	for _, p := range parts {
		total += 4 + len(p)
	}
	out := make([]byte, 0, total)
	var head [4]byte
	for _, p := range parts {
		binary.LittleEndian.PutUint32(head[:], uint32(len(p)))
		out = append(out, head[:]...)
		out = append(out, p...)
	}
	return out
}
