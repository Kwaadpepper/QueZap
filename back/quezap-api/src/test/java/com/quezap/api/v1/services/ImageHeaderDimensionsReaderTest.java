package com.quezap.api.v1.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;

import com.quezap.api.v1.exceptions.InvalidFileException;
import com.quezap.domain.models.valueobjects.pictures.PictureType;

import org.junit.jupiter.api.Test;

class ImageHeaderDimensionsReaderTest {

  @Test
  void shouldReadPngIhdrDimensions() {
    final var png = buildPngHeader(1920, 1080);

    final var dimensions = ImageHeaderDimensionsReader.read(png, PictureType.PNG);

    assertThat(dimensions.width()).isEqualTo(1920);
    assertThat(dimensions.height()).isEqualTo(1080);
  }

  @Test
  void shouldReadJpegSof0Dimensions() {
    final var jpeg = buildJpegWithSof(0xC0, 1280, 720);

    final var dimensions = ImageHeaderDimensionsReader.read(jpeg, PictureType.JPG);

    assertThat(dimensions.width()).isEqualTo(1280);
    assertThat(dimensions.height()).isEqualTo(720);
  }

  @Test
  void shouldReadJpegSof2ProgressiveDimensions() {
    final var jpeg = buildJpegWithSof(0xC2, 800, 600);

    final var dimensions = ImageHeaderDimensionsReader.read(jpeg, PictureType.JPG);

    assertThat(dimensions.width()).isEqualTo(800);
    assertThat(dimensions.height()).isEqualTo(600);
  }

  @Test
  void shouldReadWebpVp8Dimensions() {
    final var webp = buildWebpVp8Header(640, 480);

    final var dimensions = ImageHeaderDimensionsReader.read(webp, PictureType.WEBP);

    assertThat(dimensions.width()).isEqualTo(640);
    assertThat(dimensions.height()).isEqualTo(480);
  }

  @Test
  void shouldReadWebpVp8lDimensions() {
    final var webp = buildWebpVp8lHeader(1024, 768);

    final var dimensions = ImageHeaderDimensionsReader.read(webp, PictureType.WEBP);

    assertThat(dimensions.width()).isEqualTo(1024);
    assertThat(dimensions.height()).isEqualTo(768);
  }

  @Test
  void shouldReadWebpVp8xDimensions() {
    final var webp = buildWebpVp8xHeader(2560, 1440);

    final var dimensions = ImageHeaderDimensionsReader.read(webp, PictureType.WEBP);

    assertThat(dimensions.width()).isEqualTo(2560);
    assertThat(dimensions.height()).isEqualTo(1440);
  }

  @Test
  void shouldRejectDecompressionBombExceedingMaxDimension() {
    final var bombPng = buildPngHeader(12_001, 100);

    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(bombPng, PictureType.PNG))
        .isInstanceOf(InvalidFileException.class)
        .hasMessageContaining("maximum allowed size");
  }

  @Test
  void shouldRejectDecompressionBombExceedingMaxPixels() {
    // 7000 * 7000 = 49,000,000 > 40,000,000 pixels (even though each side <= 12000)
    final var bombPng = buildPngHeader(7_000, 7_000);

    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(bombPng, PictureType.PNG))
        .isInstanceOf(InvalidFileException.class)
        .hasMessageContaining("pixel count");
  }

  @Test
  void shouldRejectWebpVp8xDecompressionBomb() {
    final var bombWebp = buildWebpVp8xHeader(15_000, 15_000);

    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(bombWebp, PictureType.WEBP))
        .isInstanceOf(InvalidFileException.class);
  }

  @Test
  void shouldRejectZeroDimensionsAndCorruptedHeaders() {
    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(new byte[0], PictureType.PNG))
        .isInstanceOf(InvalidFileException.class);

    final var zeroPng = buildPngHeader(0, 100);
    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(zeroPng, PictureType.PNG))
        .isInstanceOf(InvalidFileException.class);

    final var fakeJpeg = new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xD9};
    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(fakeJpeg, PictureType.JPG))
        .isInstanceOf(InvalidFileException.class);

    final var truncatedWebp = new byte[] {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'};
    assertThatThrownBy(() -> ImageHeaderDimensionsReader.read(truncatedWebp, PictureType.WEBP))
        .isInstanceOf(InvalidFileException.class);
  }

  private static byte[] buildPngHeader(int width, int height) {
    final var bytes = new byte[24];
    final byte[] sig = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    System.arraycopy(sig, 0, bytes, 0, sig.length);
    // IHDR length = 13
    bytes[11] = 13;
    bytes[12] = 'I';
    bytes[13] = 'H';
    bytes[14] = 'D';
    bytes[15] = 'R';
    writeUint32Be(bytes, 16, width);
    writeUint32Be(bytes, 20, height);
    return bytes;
  }

  private static byte[] buildJpegWithSof(int sofMarker, int width, int height) {
    final var out = new ByteArrayOutputStream();
    // SOI
    out.write(0xFF);
    out.write(0xD8);
    // APP0 dummy segment (length = 6)
    out.write(0xFF);
    out.write(0xE0);
    out.write(0x00);
    out.write(0x06);
    out.write(0x4A);
    out.write(0x46);
    out.write(0x49);
    out.write(0x46);
    // SOF segment (length = 11)
    out.write(0xFF);
    out.write(sofMarker);
    out.write(0x00);
    out.write(0x0B);
    out.write(0x08); // precision
    out.write((height >>> 8) & 0xFF);
    out.write(height & 0xFF);
    out.write((width >>> 8) & 0xFF);
    out.write(width & 0xFF);
    out.write(0x01); // components
    out.write(0x01);
    out.write(0x11);
    out.write(0x00);
    // EOI
    out.write(0xFF);
    out.write(0xD9);
    return out.toByteArray();
  }

  private static byte[] buildWebpVp8Header(int width, int height) {
    final var bytes = new byte[30];
    writeAscii(bytes, 0, "RIFF");
    writeAscii(bytes, 8, "WEBP");
    writeAscii(bytes, 12, "VP8 ");
    bytes[20] = 0x00; // key frame
    bytes[23] = (byte) 0x9D;
    bytes[24] = 0x01;
    bytes[25] = 0x2A;
    bytes[26] = (byte) (width & 0xFF);
    bytes[27] = (byte) ((width >>> 8) & 0x3F);
    bytes[28] = (byte) (height & 0xFF);
    bytes[29] = (byte) ((height >>> 8) & 0x3F);
    return bytes;
  }

  private static byte[] buildWebpVp8lHeader(int width, int height) {
    final var bytes = new byte[25];
    writeAscii(bytes, 0, "RIFF");
    writeAscii(bytes, 8, "WEBP");
    writeAscii(bytes, 12, "VP8L");
    bytes[20] = 0x2F;
    final int bits = ((width - 1) & 0x3FFF) | (((height - 1) & 0x3FFF) << 14);
    bytes[21] = (byte) (bits & 0xFF);
    bytes[22] = (byte) ((bits >>> 8) & 0xFF);
    bytes[23] = (byte) ((bits >>> 16) & 0xFF);
    bytes[24] = (byte) ((bits >>> 24) & 0xFF);
    return bytes;
  }

  private static byte[] buildWebpVp8xHeader(int width, int height) {
    final var bytes = new byte[30];
    writeAscii(bytes, 0, "RIFF");
    writeAscii(bytes, 8, "WEBP");
    writeAscii(bytes, 12, "VP8X");
    final int wMinus1 = width - 1;
    final int hMinus1 = height - 1;
    bytes[24] = (byte) (wMinus1 & 0xFF);
    bytes[25] = (byte) ((wMinus1 >>> 8) & 0xFF);
    bytes[26] = (byte) ((wMinus1 >>> 16) & 0xFF);
    bytes[27] = (byte) (hMinus1 & 0xFF);
    bytes[28] = (byte) ((hMinus1 >>> 8) & 0xFF);
    bytes[29] = (byte) ((hMinus1 >>> 16) & 0xFF);
    return bytes;
  }

  private static void writeUint32Be(byte[] target, int offset, int value) {
    target[offset] = (byte) ((value >>> 24) & 0xFF);
    target[offset + 1] = (byte) ((value >>> 16) & 0xFF);
    target[offset + 2] = (byte) ((value >>> 8) & 0xFF);
    target[offset + 3] = (byte) (value & 0xFF);
  }

  private static void writeAscii(byte[] target, int offset, String value) {
    for (var i = 0; i < value.length(); i++) {
      target[offset + i] = (byte) value.charAt(i);
    }
  }
}
