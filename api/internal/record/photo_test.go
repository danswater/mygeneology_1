package record

import (
	"bytes"
	"os"
	"testing"

	"github.com/davidbyttow/govips/v2/vips"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func TestMain(m *testing.M) {
	vips.LoggingSettings(nil, vips.LogLevelError)
	if err := vips.Startup(nil); err != nil {
		panic(err)
	}
	code := m.Run()
	vips.Shutdown()
	os.Exit(code)
}

func TestSniffPhoto(t *testing.T) {
	tests := []struct {
		name string
		data []byte
		want string
	}{
		{name: "jpeg", data: []byte{0xFF, 0xD8, 0xFF, 0xE0, 0, 0}, want: "jpeg"},
		{name: "png", data: []byte("\x89PNG\r\n\x1a\n...."), want: "png"},
		{name: "heic", data: append([]byte{0, 0, 0, 0x18}, []byte("ftypheic....")...), want: "heic"},
		{name: "heic, mif1 brand", data: append([]byte{0, 0, 0, 0x18}, []byte("ftypmif1....")...), want: "heic"},
		{name: "gif", data: []byte("GIF89a......"), want: ""},
		{name: "mif1 listing avif is not heic", data: append([]byte{0, 0, 0, 0x1c}, []byte("ftypmif1\x00\x00\x00\x00mif1avifmiaf")...), want: ""},
		{name: "msf1 listing avis is not heic", data: append([]byte{0, 0, 0, 0x18}, []byte("ftypmsf1\x00\x00\x00\x00avis")...), want: ""},
		{name: "mif1 listing heic is heic", data: append([]byte{0, 0, 0, 0x18}, []byte("ftypmif1\x00\x00\x00\x00heic")...), want: "heic"},
		{name: "avif is not heic", data: append([]byte{0, 0, 0, 0x18}, []byte("ftypavif....")...), want: ""},
		{name: "empty", data: nil, want: ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := SniffPhoto(tt.data); got != tt.want {
				t.Fatalf("SniffPhoto() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestReadPhoto(t *testing.T) {
	jpeg := testJPEG(t, 400, 300)
	tests := []struct {
		name       string
		data       []byte
		wantReason string
	}{
		{name: "21 MB jpeg is too large", data: append(append([]byte{}, jpeg...), make([]byte, 21<<20)...), wantReason: ReasonTooLarge},
		{name: "gif is the wrong type", data: []byte("GIF89a\x01\x00\x01\x00\x00\x00\x00;"), wantReason: ReasonWrongType},
		{name: "jpeg is accepted, whatever its name", data: jpeg},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := ReadPhoto(bytes.NewReader(tt.data))
			if tt.wantReason == "" {
				if err != nil {
					t.Fatalf("ReadPhoto() = %v, want nil", err)
				}
				return
			}
			apiErr, ok := shared.AsError(err)
			if !ok || apiErr.Code != shared.CodePhotoRefused || apiErr.Details["reason"] != tt.wantReason {
				t.Fatalf("ReadPhoto() = %v, want photo_refused %s", err, tt.wantReason)
			}
		})
	}
}

func TestProcessPhoto(t *testing.T) {
	heic, err := os.ReadFile("testdata/rotated-gps.heic")
	if err != nil {
		t.Fatal(err)
	}
	rotatedJPEG, err := os.ReadFile("testdata/rotated-gps.jpg")
	if err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name                 string
		data                 []byte
		wantLarge, wantThumb [2]int
	}{
		// Coded 1600x900 with a 90° rotation (irot, as phones write it) and GPS: upright is 900x1600.
		{name: "heic with rotation and gps", data: heic, wantLarge: [2]int{675, 1200}, wantThumb: [2]int{135, 240}},
		// 1600x900 with EXIF orientation 6 (rotate 90) and GPS.
		{name: "jpeg with exif rotation and gps", data: rotatedJPEG, wantLarge: [2]int{675, 1200}, wantThumb: [2]int{135, 240}},
		{name: "wide jpeg", data: testJPEG(t, 3000, 2000), wantLarge: [2]int{1200, 800}, wantThumb: [2]int{240, 160}},
		{name: "small jpeg is not enlarged", data: testJPEG(t, 600, 400), wantLarge: [2]int{600, 400}, wantThumb: [2]int{240, 160}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			large, thumb, err := ProcessPhoto(tt.data)
			if err != nil {
				t.Fatalf("ProcessPhoto() = %v", err)
			}
			checkJPEG(t, "large", large, tt.wantLarge)
			checkJPEG(t, "thumb", thumb, tt.wantThumb)
		})
	}
}

func checkJPEG(t *testing.T, label string, data []byte, wantSize [2]int) {
	t.Helper()
	if SniffPhoto(data) != "jpeg" {
		t.Fatalf("%s is not a JPEG", label)
	}
	img, err := vips.NewImageFromBuffer(data)
	if err != nil {
		t.Fatalf("%s: %v", label, err)
	}
	defer img.Close()
	if got := [2]int{img.Width(), img.Height()}; got != wantSize {
		t.Fatalf("%s size = %v, want %v", label, got, wantSize)
	}
	if img.HasExif() || img.HasICCProfile() || img.HasIPTC() {
		t.Fatalf("%s kept metadata", label)
	}
	if bytes.Contains(data, []byte("Exif")) || bytes.Contains(data, []byte("GPS")) || bytes.Contains(data, []byte("TestCamera")) {
		t.Fatalf("%s holds metadata bytes", label)
	}
	if img.Orientation() > 1 {
		t.Fatalf("%s orientation = %d, want upright pixels", label, img.Orientation())
	}
}

func testJPEG(t *testing.T, width, height int) []byte {
	t.Helper()
	img, err := vips.XYZ(width, height)
	if err != nil {
		t.Fatal(err)
	}
	defer img.Close()
	if err := img.ExtractBand(0, 1); err != nil {
		t.Fatal(err)
	}
	if err := img.Cast(vips.BandFormatUchar); err != nil {
		t.Fatal(err)
	}
	out, _, err := img.ExportJpeg(vips.NewJpegExportParams())
	if err != nil {
		t.Fatal(err)
	}
	return out
}
