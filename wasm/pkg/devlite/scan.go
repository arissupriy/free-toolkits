package devlite

// scanJSON menghitung statistik JSON mentah dalam satu pass tanpa validasi
// penuh: jumlah kunci objek, kedalaman maksimum, dan jenis nilai terluar.
// Berhenti dengan anggun pada input rusak (statistik bersifat best-effort).
func scanJSON(input []byte) (keys int, maxDepth int, topKind string) {
	type frame struct {
		isObject  bool
		expectKey bool
	}
	var stack []frame
	i := 0
	n := len(input)
	// Jenis nilai terluar dari byte non-spasi pertama.
	for i < n {
		c := input[i]
		if c == ' ' || c == '\t' || c == '\n' || c == '\r' {
			i++
			continue
		}
		switch {
		case c == '{':
			topKind = "object"
		case c == '[':
			topKind = "array"
		case c == '"':
			topKind = "string"
		case c == 't' || c == 'f':
			topKind = "bool"
		case c == 'n':
			topKind = "null"
		default:
			topKind = "number"
		}
		break
	}
	for i < n {
		c := input[i]
		switch {
		case c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == ',':
			if c == ',' && len(stack) > 0 && stack[len(stack)-1].isObject {
				stack[len(stack)-1].expectKey = true
			}
			i++
		case c == '{':
			stack = append(stack, frame{isObject: true, expectKey: true})
			if len(stack) > maxDepth {
				maxDepth = len(stack)
			}
			i++
		case c == '[':
			stack = append(stack, frame{isObject: false})
			if len(stack) > maxDepth {
				maxDepth = len(stack)
			}
			i++
		case c == '}' || c == ']':
			if len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
			// Nilai (objek/array) selesai: objek induk kembali menunggu kunci.
			if len(stack) > 0 && stack[len(stack)-1].isObject {
				stack[len(stack)-1].expectKey = true
			}
			i++
		case c == '"':
			// Pindai string sampai penutup (lewati escape \" \\ \uXXXX).
			j := i + 1
			for j < n {
				if input[j] == '\\' {
					j += 2
					continue
				}
				if input[j] == '"' {
					break
				}
				j++
			}
			if j >= n {
				return keys, maxDepth, topKind
			}
			// Kunci bila di dalam objek, sedang menunggu kunci, dan diikuti ':'.
			if len(stack) > 0 && stack[len(stack)-1].isObject && stack[len(stack)-1].expectKey {
				k := j + 1
				for k < n && (input[k] == ' ' || input[k] == '\t' || input[k] == '\n' || input[k] == '\r') {
					k++
				}
				if k < n && input[k] == ':' {
					keys++
					stack[len(stack)-1].expectKey = false
				}
			} else if len(stack) > 0 && stack[len(stack)-1].isObject {
				// Nilai string selesai di dalam objek.
				stack[len(stack)-1].expectKey = true
			}
			i = j + 1
		case c == ':':
			i++
		default:
			// Literal/angka: lewati sampai pemisah struktural.
			for i < n {
				c2 := input[i]
				if c2 == ' ' || c2 == '\t' || c2 == '\n' || c2 == '\r' || c2 == ',' || c2 == '}' || c2 == ']' || c2 == ':' {
					break
				}
				i++
			}
			if len(stack) > 0 && stack[len(stack)-1].isObject {
				stack[len(stack)-1].expectKey = true
			}
		}
	}
	return keys, maxDepth, topKind
}
